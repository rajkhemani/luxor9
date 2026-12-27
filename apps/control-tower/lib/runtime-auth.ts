import { auth } from "@clerk/nextjs/server";
import { isClerkEnabled, requireClerkInProduction } from "./auth-mode";
import { resolveDemoScope } from "./require-user";

// CopilotKit keeps its own replay history, separate from agent checkpoints.
export async function identifyTowerUser() {
  const scope = await resolveDemoScope();
  if (!scope.ok) throw new Error("Tower session required");
  return { id: scope.scopeKey, name: "Tower user" };
}

export async function authorizedAguiFetch(input: RequestInfo | URL, init?: RequestInit) {
  if (requireClerkInProduction()) return new Response(null, { status: 503 });
  const headers = new Headers(init?.headers);
  headers.delete("X-Demo-User");
  headers.delete("Authorization");
  if (isClerkEnabled()) {
    const session = await auth();
    const token = session.userId && (await session.getToken());
    if (!token) return new Response(null, { status: 401 });
    headers.set("Authorization", `Bearer ${token}`);
  }
  return fetch(input, { ...init, headers });
}
