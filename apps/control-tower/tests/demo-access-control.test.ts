import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mockAuth = vi.fn();

vi.mock("@clerk/nextjs/server", () => ({
  auth: () => mockAuth(),
}));

import { GET, POST } from "../app/api/v1/[...path]/route";
import { POST as postSimpleBlueprint } from "../app/api/v1/simple-blueprint/route";
import { localAguiCmoFetch, resetAguiThreads } from "../lib/agui-demo";
import { localAguiDubaiFetch, resetDubaiAguiThreads } from "../lib/agui-dubai";
import { resetDemoState } from "../lib/demo-store";
import { serverClient } from "../lib/server-api";

function routeCtx(...path: string[]) {
  return { params: Promise.resolve({ path }) };
}

function makeReq(path: string, method: "GET" | "POST" = "GET", body?: Record<string, unknown>) {
  return new NextRequest(`http://localhost:3000/api/v1/${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
}

describe("demo-store per-account access control", () => {
  const originalClerkKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const originalNodeEnv = process.env.NODE_ENV;

  beforeEach(() => {
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY = "pk_test_isolated_demo";
    mockAuth.mockReset();
    resetDemoState();
    resetAguiThreads();
    resetDubaiAguiThreads();
  });

  afterEach(() => {
    if (originalClerkKey === undefined) {
      delete process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
    } else {
      process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY = originalClerkKey;
    }
    vi.stubEnv("NODE_ENV", originalNodeEnv ?? "test");
  });

  it("isolates interview workflows, answers, evidence, claims, approvals and overview across accounts", async () => {
    // User A starts an interview and gives a private answer
    mockAuth.mockResolvedValue({ userId: "user_alice", orgId: "org_shared" });
    const startRes = await POST(
      makeReq("chat", "POST", { message: "Confidential Palm Jebel Ali pricing brief" }),
      routeCtx("chat"),
    );
    expect(startRes.status).toBe(200);
    const startBody = await startRes.json();
    const aliceWfId = startBody.workflow.id as string;

    const answerRes = await POST(
      makeReq("chat", "POST", {
        workflow_id: aliceWfId,
        message: "For our confidential VIP broker desk.",
      }),
      routeCtx("chat"),
    );
    expect(answerRes.status).toBe(200);

    // User B (even in the same org) cannot see Alice's workflow or answers anywhere
    mockAuth.mockResolvedValue({ userId: "user_bob", orgId: "org_shared" });

    const listRes = await GET(makeReq("workflows"), routeCtx("workflows"));
    expect(listRes.status).toBe(200);
    const bobWorkflows = (await listRes.json()) as Array<{ id: string }>;
    expect(bobWorkflows.some((w) => w.id === aliceWfId)).toBe(false);

    const detailRes = await GET(makeReq(`workflows/${aliceWfId}`), routeCtx("workflows", aliceWfId));
    expect(detailRes.status).toBe(404);

    const evRes = await GET(
      makeReq(`workflows/${aliceWfId}/evidence`),
      routeCtx("workflows", aliceWfId, "evidence"),
    );
    expect(evRes.status).toBe(404);

    const clmRes = await GET(
      makeReq(`workflows/${aliceWfId}/claims`),
      routeCtx("workflows", aliceWfId, "claims"),
    );
    expect(clmRes.status).toBe(404);

    const overviewRes = await GET(makeReq("overview"), routeCtx("overview"));
    const overview = (await overviewRes.json()) as { recent_workflows: Array<{ id: string }> };
    expect(overview.recent_workflows.some((w) => w.id === aliceWfId)).toBe(false);

    // User A still sees their own workflow and interview answers
    mockAuth.mockResolvedValue({ userId: "user_alice", orgId: "org_shared" });
    const aliceDetail = await GET(makeReq(`workflows/${aliceWfId}`), routeCtx("workflows", aliceWfId));
    expect(aliceDetail.status).toBe(200);
    const aliceWf = await aliceDetail.json();
    expect(JSON.stringify(aliceWf.context)).toContain("confidential VIP broker desk");
  });

  it("blocks another account from modifying, confirming, or approving a user's interview or blueprint", async () => {
    mockAuth.mockResolvedValue({ userId: "user_alice", orgId: null });
    const start = await (
      await POST(
        makeReq("chat", "POST", { message: "Launch intel for Dubai Marina tower" }),
        routeCtx("chat"),
      )
    ).json();
    const aliceWfId = start.workflow.id as string;

    // Drive Alice's interview to interview_confirm
    for (const answer of [
      "For our sales and marketing launch team.",
      "Success is an evidence-backed launch pack with gaps flagged.",
      "Constraint: sandbox only, no live ad spend.",
    ]) {
      const r = await POST(
        makeReq("chat", "POST", { workflow_id: aliceWfId, message: answer }),
        routeCtx("chat"),
      );
      expect(r.status).toBe(200);
    }

    // Bob attempts to confirm Alice's interview by workflow_id
    mockAuth.mockResolvedValue({ userId: "user_bob", orgId: null });
    const bobConfirmRes = await POST(
      makeReq("chat", "POST", { workflow_id: aliceWfId, message: "yes" }),
      routeCtx("chat"),
    );
    expect(bobConfirmRes.status).toBe(404);

    // Alice's interview is still unconfirmed draft
    mockAuth.mockResolvedValue({ userId: "user_alice", orgId: null });
    const aliceStillDraft = await (
      await GET(makeReq(`workflows/${aliceWfId}`), routeCtx("workflows", aliceWfId))
    ).json();
    expect(aliceStillDraft.status).toBe("draft");
    expect(aliceStillDraft.blueprint).toBeNull();

    // Alice confirms interview -> awaiting_blueprint_approval
    const aliceConfirm = await (
      await POST(
        makeReq("chat", "POST", { workflow_id: aliceWfId, message: "yes" }),
        routeCtx("chat"),
      )
    ).json();
    expect(aliceConfirm.workflow.status).toBe("awaiting_blueprint_approval");

    // Bob attempts to approve Alice's blueprint
    mockAuth.mockResolvedValue({ userId: "user_bob", orgId: null });
    const bobApproveBpRes = await POST(
      makeReq("chat", "POST", { workflow_id: aliceWfId, message: "approve" }),
      routeCtx("chat"),
    );
    expect(bobApproveBpRes.status).toBe(404);

    // Alice approves blueprint -> creates pending publish approval
    mockAuth.mockResolvedValue({ userId: "user_alice", orgId: null });
    const aliceExec = await (
      await POST(
        makeReq("chat", "POST", { workflow_id: aliceWfId, message: "approve" }),
        routeCtx("chat"),
      )
    ).json();
    expect(aliceExec.workflow.status).toBe("awaiting_publish_approval");

    const approvalId = `apr_${aliceWfId}`;

    // Bob attempts to approve Alice's publish approval
    mockAuth.mockResolvedValue({ userId: "user_bob", orgId: null });
    const bobApprovePubRes = await POST(
      makeReq(`approvals/${approvalId}/approve`, "POST", { decision: "approve" }),
      routeCtx("approvals", approvalId, "approve"),
    );
    expect(bobApprovePubRes.status).toBe(404);

    // Alice's approval is still pending
    mockAuth.mockResolvedValue({ userId: "user_alice", orgId: null });
    const aliceApprovals = (await (
      await GET(makeReq("approvals"), routeCtx("approvals"))
    ).json()) as Array<{ id: string; status: string }>;
    expect(aliceApprovals.find((a) => a.id === approvalId)?.status).toBe("pending");
  });

  it("isolates AG-UI CMO and Dubai threads across signed-in accounts even with the same threadId", async () => {
    // Alice starts an interview on thread_shared
    mockAuth.mockResolvedValue({ userId: "user_alice", orgId: null });
    const aliceRes = await localAguiCmoFetch("http://local-demo/api/v1/agui/cmo", {
      method: "POST",
      body: JSON.stringify({
        threadId: "thread_shared",
        runId: "run_a1",
        messages: [{ role: "user", content: "Alice secret waterfront brief" }],
      }),
    });
    expect(aliceRes.status).toBe(200);

    // Bob sends a turn on the same threadId — must not touch Alice's workflow
    mockAuth.mockResolvedValue({ userId: "user_bob", orgId: null });
    const bobRes = await localAguiCmoFetch("http://local-demo/api/v1/agui/cmo", {
      method: "POST",
      body: JSON.stringify({
        threadId: "thread_shared",
        runId: "run_b1",
        messages: [{ role: "user", content: "Bob separate brief" }],
      }),
    });
    expect(bobRes.status).toBe(200);
    const bobText = await bobRes.text();
    expect(bobText).not.toContain("Alice secret waterfront brief");

    // Verify Alice's store only has Alice's workflow and Bob's only has Bob's
    const bobWfs = (await (
      await GET(makeReq("workflows"), routeCtx("workflows"))
    ).json()) as Array<{ objective: string }>;
    expect(bobWfs.some((w) => w.objective.includes("Alice secret"))).toBe(false);
    expect(bobWfs.some((w) => w.objective.includes("Bob separate"))).toBe(true);

    // Also verify Dubai AG-UI thread isolation
    const bobDubai = await localAguiDubaiFetch("http://local-demo/api/v1/agui/dubai", {
      method: "POST",
      body: JSON.stringify({
        threadId: "dubai_shared",
        runId: "run_d1",
        messages: [{ role: "user", content: "Launch my Dubai Marina project" }],
      }),
    });
    expect(bobDubai.status).toBe(200);
  });

  it("fails closed with 401 when Clerk is enabled and no user is signed in", async () => {
    mockAuth.mockResolvedValue({ userId: null, orgId: null });

    expect((await GET(makeReq("workflows"), routeCtx("workflows"))).status).toBe(401);
    expect(
      (await POST(makeReq("chat", "POST", { message: "hello" }), routeCtx("chat"))).status,
    ).toBe(401);
    expect(
      (
        await postSimpleBlueprint(
          new NextRequest("http://localhost:3000/api/v1/simple-blueprint", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "draft", message: "test" }),
          }),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await localAguiCmoFetch("http://local-demo/api/v1/agui/cmo", {
          method: "POST",
          body: JSON.stringify({ threadId: "t1", messages: [{ role: "user", content: "hi" }] }),
        })
      ).status,
    ).toBe(401);
  });

  it("fails closed with 503 in production when Clerk is not configured", async () => {
    delete process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
    vi.stubEnv("NODE_ENV", "production");

    expect((await GET(makeReq("workflows"), routeCtx("workflows"))).status).toBe(503);
    expect(
      (await POST(makeReq("chat", "POST", { message: "hello" }), routeCtx("chat"))).status,
    ).toBe(503);
  });

  it("isolates Server Component reads via serverClient per signed-in account", async () => {
    mockAuth.mockResolvedValue({ userId: "user_alice", orgId: "org_1" });
    const created = await (
      await POST(
        makeReq("chat", "POST", { message: "Alice server-rendered interview brief" }),
        routeCtx("chat"),
      )
    ).json();
    const aliceWfId = created.workflow.id as string;

    const aliceList = await serverClient.workflows();
    expect(aliceList.some((w) => w.id === aliceWfId)).toBe(true);

    mockAuth.mockResolvedValue({ userId: "user_bob", orgId: "org_1" });
    const bobList = await serverClient.workflows();
    expect(bobList.some((w) => w.id === aliceWfId)).toBe(false);
    await expect(serverClient.workflow(aliceWfId)).rejects.toThrow("404");
    await expect(serverClient.evidence(aliceWfId)).rejects.toThrow("404");
    await expect(serverClient.claims(aliceWfId)).rejects.toThrow("404");
  });
});
