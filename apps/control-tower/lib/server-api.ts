import { auth } from "@clerk/nextjs/server";
import { API_BASE, type OverviewData, type Workflow } from "./api";
import { isClerkEnabled } from "./auth-mode";
import { getDemoState, getOverview, listAgents } from "./demo-store";
import { resolveDemoScope } from "./require-user";

async function serverApi<T>(path: string): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (isClerkEnabled()) {
    const session = await auth();
    const token = await session.getToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }
  const res = await fetch(`${API_BASE}${path}`, { headers, cache: "no-store" });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`HTTP ${res.status}: ${text || res.statusText}`);
  }
  return res.json() as Promise<T>;
}

async function scopedState() {
  const scope = await resolveDemoScope();
  if (!scope.ok) {
    throw new Error(`HTTP ${scope.response.status}: Unauthorized`);
  }
  return getDemoState(scope.scopeKey);
}

/** Server-Component API client with server-verified per-account demo-store isolation. */
export const serverClient = {
  overview: async (): Promise<OverviewData> =>
    API_BASE ? serverApi<OverviewData>("/api/v1/overview") : getOverview(await scopedState()),
  workflows: async (): Promise<Workflow[]> =>
    API_BASE ? serverApi<Workflow[]>("/api/v1/workflows") : (await scopedState()).workflows,
  workflow: async (id: string): Promise<Workflow> => {
    if (API_BASE) return serverApi<Workflow>(`/api/v1/workflows/${id}`);
    const state = await scopedState();
    const wf = state.workflows.find((w) => w.id === id);
    if (!wf) throw new Error("HTTP 404: Workflow not found");
    return wf;
  },
  evidence: async (workflowId: string) => {
    if (API_BASE) {
      return serverApi<
        Array<{
          source_id: string;
          title: string;
          canonical_uri: string;
          source_type: string;
          content_hash: string;
          excerpts: string[];
        }>
      >(`/api/v1/workflows/${workflowId}/evidence`);
    }
    const state = await scopedState();
    if (!state.workflows.some((w) => w.id === workflowId)) {
      throw new Error("HTTP 404: Workflow not found");
    }
    return state.evidenceByWorkflow[workflowId] ?? [];
  },
  claims: async (workflowId: string) => {
    if (API_BASE) {
      return serverApi<
        Array<{
          id: string;
          claim_text: string;
          claim_type: string;
          status: string;
          confidence: number;
        }>
      >(`/api/v1/workflows/${workflowId}/claims`);
    }
    const state = await scopedState();
    if (!state.workflows.some((w) => w.id === workflowId)) {
      throw new Error("HTTP 404: Workflow not found");
    }
    return state.claimsByWorkflow[workflowId] ?? [];
  },
  agents: async (): Promise<Record<string, unknown>> =>
    API_BASE ? serverApi<Record<string, unknown>>("/api/v1/agents") : listAgents(),
  metering: async () => {
    if (API_BASE) {
      return serverApi<
        Array<{ id: string; event_name: string; workflow_id: string | null; units: number }>
      >("/api/v1/metering");
    }
    return (await scopedState()).metering;
  },
};
