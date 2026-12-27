import { expect, it, vi } from "vitest";

const session = vi.hoisted(() => vi.fn());
vi.mock("@clerk/nextjs/server", () => ({ auth: session }));

import { identifyTowerUser, authorizedAguiFetch } from "../lib/runtime-auth";

it("binds the CopilotKit runner to the verified user and active organization", async () => {
  vi.stubEnv("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "pk_test_local");
  session.mockResolvedValue({ userId: "alice", orgId: "org1" });
  expect((await identifyTowerUser()).id).toBe("clerk:org1:alice");
  session.mockResolvedValue({ userId: "alice", orgId: "org2" });
  expect((await identifyTowerUser()).id).toBe("clerk:org2:alice");
  session.mockResolvedValue({ userId: null });
  await expect(identifyTowerUser()).rejects.toThrow();
  vi.unstubAllEnvs();
});

it("stops before forwarding when the authenticated session has no backend token", async () => {
  vi.stubEnv("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "pk_test_local");
  session.mockResolvedValue({ userId: "alice", getToken: async () => null });
  const upstream = vi.fn();
  vi.stubGlobal("fetch", upstream);
  expect((await authorizedAguiFetch("http://local.invalid")).status).toBe(401);
  expect(upstream).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
