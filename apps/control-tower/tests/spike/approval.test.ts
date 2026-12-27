import React from "react";
import type { AgentsConfig } from "@copilotkit/runtime/v2";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { HttpAgent } from "@ag-ui/client";
import { ApprovalCard, decide, readApproval, streamApproval } from "./ApprovalCard";

const session = vi.hoisted(() => vi.fn());
vi.mock("@clerk/nextjs/server", () => ({ auth: session }));
import { identifyTowerUser } from "../../lib/runtime-auth";

it("keeps actions unavailable on incomplete, interrupted or invalid snapshots", () => {
  for (const state of [null, {}, { status: "approved" }, { id: "../", status: "pending" }]) {
    expect(readApproval(state)).toBeNull();
  }
  const html = renderToStaticMarkup(
    React.createElement(ApprovalCard, { approval: null, onDecision: vi.fn() }),
  );
  expect(html).not.toContain("<button");
});

const snapshot = {
  id: crypto.randomUUID(),
  status: "pending",
  action: "budget_spend",
  resource_id: "synthetic-budget",
};

it("discards a pending snapshot when the stream disconnects", async () => {
  const agent = new HttpAgent({
    url: "http://runtime.invalid",
    fetch: async () => {
      const frames = [
        { type: "RUN_STARTED", threadId: "fixture", runId: "run" },
        { type: "STATE_SNAPSHOT", snapshot },
      ];
      return new Response(
        frames.map((frame) => "data: " + JSON.stringify(frame) + "\n\n").join(""),
        { headers: { "Content-Type": "text/event-stream" } },
      );
    },
  });
  const seen = vi.fn();
  expect(await streamApproval(agent, seen)).toBeNull();
  expect(seen).toHaveBeenCalledOnce();
});

it("never reports success on a mismatched receipt or transport failure", async () => {
  await expect(
    decide(snapshot, "reject", async () =>
      Response.json({ ...snapshot, id: crypto.randomUUID(), status: "rejected" }),
    ),
  ).rejects.toThrow("Unconfirmed");
  await expect(
    decide(snapshot, "approve", async () => {
      throw new Error("offline");
    }),
  ).rejects.toThrow("offline");
});

const port = Number(process.env.L9_SPIKE_PORT);
it.skipIf(!port).each(["approve", "reject"] as const)(
  "streams through CopilotKit and submits %s to the local Trust Engine",
  async (decision) => {
    vi.stubEnv("COPILOTKIT_TELEMETRY_DISABLED", "true");
    vi.stubEnv("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "pk_test_local");
    session.mockResolvedValue({ userId: "alice", orgId: "org1" });
    const { CopilotRuntime, createCopilotRuntimeHandler } = await import("@copilotkit/runtime/v2");
    const base = "http://127.0.0.1:" + port;
    const runtime = new CopilotRuntime({
      // Tower and the runtime resolve separate copies of AbstractAgent.
      agents: { preview: new HttpAgent({ url: base + "/stream" }) } as unknown as AgentsConfig,
      identifyUser: identifyTowerUser,
    });
    const handle = createCopilotRuntimeHandler({ runtime, activateChannels: false });
    const agent = new HttpAgent({
      threadId: crypto.randomUUID(),
      url: "http://runtime.invalid/agent/preview/run",
      fetch: (url, init) => handle(new Request(url, init)),
    });
    // The server cannot finish the SSE response until the client sees state.
    const seen = vi.fn(async () => {
      const response = await fetch(base + "/release", { method: "POST" });
      if (!response.ok) throw new Error("Failed to release fixture");
    });
    const approval = await streamApproval(agent, seen);
    expect(seen).toHaveBeenCalledOnce();
    if (!approval) throw new Error("Missing approval");
    const html = renderToStaticMarkup(
      React.createElement(ApprovalCard, { approval, onDecision: vi.fn() }),
    );
    expect(html).toContain("budget_spend");
    expect(html).toContain("synthetic-budget");
    expect(html).toContain("Approve");
    expect(html).toContain("Reject");

    const history = () =>
      handle(new Request("http://runtime.invalid/threads/" + agent.threadId + "/events"));
    expect(await (await history()).text()).toContain(approval.id);
    session.mockResolvedValue({ userId: "bob", orgId: "org1" });
    const other = await history();
    expect(await other.json()).toEqual({ events: [] });
    session.mockResolvedValue({ userId: "alice", orgId: "org1" });

    const submit = (user: string, action: "approve" | "reject" = "approve") =>
      decide(approval, action, (path, init) =>
        fetch(base + path, { ...init, headers: { ...init?.headers, "X-Demo-User": user } }),
      );
    await expect(submit("user_demo_member")).rejects.toThrow("403");
    await expect(submit("user_demo_admin")).rejects.toThrow("400");
    const card: React.ReactElement<React.HTMLAttributes<HTMLElement>> = ApprovalCard({
      approval,
      onDecision: (action) => submit("user_demo_approver", action),
    });
    const buttons = React.Children.toArray(card.props.children).filter(
      (child): child is React.ReactElement<{ children: string; onClick: () => Promise<string> }> =>
        React.isValidElement(child) && child.type === "button",
    );
    const button = buttons.find((item) => item.props.children.toLowerCase() === decision);
    if (!button) throw new Error("Decision button missing");
    await expect(button.props.onClick()).resolves.toBe(
      decision === "approve" ? "approved" : "rejected",
    );
    await expect(submit("user_demo_approver")).rejects.toThrow("400");
  },
  15000,
);
