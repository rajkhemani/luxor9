import type { HttpAgent } from "@ag-ui/client";
import { createElement as h } from "react";

type Decision = "approve" | "reject";
type Approval = {
  id: string;
  action: string;
  resource_id: string;
  status: string;
};

// This isolated preview accepts only the exact synthetic fixture.
export function readApproval(state: unknown): Approval | null {
  if (!state || typeof state !== "object") return null;
  const { id, action, resource_id, status } = state as Partial<Approval>;
  if (
    typeof id !== "string" ||
    !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id) ||
    action !== "budget_spend" ||
    resource_id !== "synthetic-budget" ||
    status !== "pending"
  ) {
    return null;
  }
  return { id, action, resource_id, status };
}

export async function decide(approval: Approval, decision: Decision, send: typeof fetch) {
  if (!readApproval(approval)) throw new Error("Approval unavailable");
  const response = await send(`/api/v1/approvals/${approval.id}/${decision}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ decision }),
  });
  if (!response.ok) throw new Error(`Decision failed (${response.status})`);
  const body = await response.json();
  const receipt = decision === "approve" ? body.approval : body;
  const expected = decision === "approve" ? "approved" : "rejected";
  if (
    receipt?.id !== approval.id ||
    receipt.action !== approval.action ||
    receipt.resource_id !== approval.resource_id ||
    receipt.status !== expected
  ) {
    throw new Error("Unconfirmed decision");
  }
  return expected;
}

export function ApprovalCard({
  approval,
  onDecision,
}: {
  approval: Approval | null;
  onDecision: (decision: Decision) => void;
}) {
  if (!approval) return h("p", { role: "status" }, "Approval unavailable");
  return h(
    "section",
    { "aria-label": "Synthetic approval preview" },
    h("h2", null, "Preview only · No funds move"),
    h("p", null, `${approval.action} · ${approval.resource_id} · ${approval.status}`),
    h("button", { type: "button", onClick: () => onDecision("approve") }, "Approve"),
    h("button", { type: "button", onClick: () => onDecision("reject") }, "Reject"),
  );
}

export async function streamApproval(agent: HttpAgent, onPending: () => Promise<void>) {
  let finished = false;
  let failed = false;
  let pendingId: string | undefined;
  try {
    await agent.runAgent(
      {},
      {
        async onStateSnapshotEvent({ event }) {
          pendingId = readApproval(event.snapshot)?.id;
          if (pendingId) await onPending();
        },
        onRunErrorEvent() {
          failed = true;
        },
        onRunFinishedEvent() {
          finished = true;
        },
      },
    );
  } catch {
    return null;
  }
  const approval = readApproval(agent.state);
  return finished && !failed && approval?.id === pendingId ? approval : null;
}
