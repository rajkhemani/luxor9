import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { isClerkEnabled, requireClerkInProduction } from "./auth-mode";
import { DEFAULT_DEMO_SCOPE } from "./demo-store";

export type DemoScopeResult =
  | { ok: true; scopeKey: string }
  | { ok: false; response: NextResponse };

export function buildDemoScopeKey(userId: string, orgId?: string | null): string {
  return orgId ? `clerk:${orgId}:${userId}` : `clerk:${userId}`;
}

/**
 * Resolve an isolated demo-store partition key from the server-verified session.
 * Fails closed when production lacks Clerk or when Clerk is enabled without a user.
 */
export async function resolveDemoScope(): Promise<DemoScopeResult> {
  if (requireClerkInProduction()) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY is required in production" },
        { status: 503 },
      ),
    };
  }
  if (!isClerkEnabled()) {
    return { ok: true, scopeKey: DEFAULT_DEMO_SCOPE };
  }
  const session = await auth();
  if (!session.userId) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
    };
  }
  return { ok: true, scopeKey: buildDemoScopeKey(session.userId, session.orgId) };
}

/** Returns an unauthorized response when auth is required and missing. */
export async function requireUserOrUnauthorized(): Promise<NextResponse | null> {
  const scope = await resolveDemoScope();
  return scope.ok ? null : scope.response;
}
