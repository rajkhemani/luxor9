# LUXOR9 — Master Status

**Operating model:** Human-on-the-Loop (HOTL)  
**Updated:** 2026-12-03  
**Source of truth repo:** `https://github.com/rajkhemani/luxor9`  
**Verification:** Cursor Team Kit `verify-this` against `main` @ `ad75843` (artifacts under `docs/evidence/verify-this-2026-12-03/`)

## LUXOR9 ENGINEERING STATUS

| Field | Value |
|---|---|
| Current phase | **PHASE 03 — Identity, auth, multi-tenancy (Phase B merged; Phase C pending)** |
| Current task | Founder choice: **L9-012** (CopilotKit onboard) vs **L9-011** (Postgres checkpointer) vs Phase C org/branch RBAC |
| Overall project status | **IN_PROGRESS** |
| Phase progress | Phase B (Clerk JWKS + Tower session) **merged via PR #18**; org/branch RBAC / RLS / rate limits still open (Phases C–G) |
| Verified features | See §Verified |
| Unverified features | See §Unverified |
| Failed tests | None in last local checks (**42 pytest**; **42 vitest**; `tsc` clean) |
| Open security issues | Branch tenancy / expanded RBAC / RLS / rate limits still open (Phases C–G) |
| Open architectural decisions | D-001…D-005 in `DECISION_REGISTER.md`; D-010 next-ticket choice still OPEN |
| Blocked tasks | None |
| Founder approvals needed | Authorize Phase C org/branch model; choose next ticket (L9-012 vs L9-011); triage conflicting open demo PRs (#14/#15/#17) |
| Evidence generated | `docs/evidence/phase-reports/P00-discovery.md`; Phase B merge; `docs/evidence/verify-this-2026-12-03/` |
| Next recommended action | Close/reconcile stale open demo PRs if needed; start Phase C **or** founder-picked L9-011/L9-012 |

## Verified (local evidence 2026-12-03 — Team Kit verify-this)

| Claim from prior MASTER_STATUS (2026-11-10) | Verdict | Fresh evidence |
|---|---|---|
| Pytest suite is **16** passed | **NOT VERIFIED** | `make api-test` → **42 passed** in 1.70s |
| API `/health` + AG-UI status respond | **VERIFIED** | Both HTTP 200 on `127.0.0.1:8000` |
| Control Tower `tsc --noEmit` clean | **VERIFIED** | `npm run typecheck` exit 0 |
| Vitest count **42** | **VERIFIED** | 11 files / 42 tests passed |

Additional verified this run:

- `GET /health` → `{"status":"ok","version":"0.1.0","service":"luxor9-api"}`
- `GET /api/v1/agui/status` → `enabled=true`, agent `luxor9_cmo` registered
- PR #18 (Phase B Clerk JWKS) and PR #19 (evidence integrity) are on `main`

## Unverified / partial

- Live web research adapters (still synthetic; PR #19 hardens verification flags).
- Postgres LangGraph checkpointer resume after process kill (L9-011).
- Pilot-grade evidence quality / eval corpus thresholds (L9-014).
- Org/branch RBAC matrix and RLS (Phase C+).
- Conflicting open Dubai-demo PRs (#14, #15 CONFLICTING, #17) need founder triage.

## Progress dimensions (independent)

| Dimension | Estimate | Basis |
|---|---|---|
| Product completeness | Thin vertical slice | Loop shape exists; research quality not pilot-grade |
| Engineering completeness | Foundation + Phase B auth | Monolith + Tower + AG-UI + Clerk JWKS on main |
| Security completeness | Phase B landed; pre-pilot | JWKS + fail-closed gates merged; tenancy/RBAC/RLS remain |
| Test/verification completeness | Early–mid | 42/42 API+UI unit; Playwright e2e not yet |
| Deployment readiness | Local/pilot draft | Compose + Render blueprint; not founder-authorized prod |

## Open pull requests (as of 2026-12-03)

| PR | Title | Notes |
|---|---|---|
| [#15](https://github.com/rajkhemani/luxor9/pull/15) | Full system update: harden Dubai demo + HOTL refresh | **CONFLICTING** with main; founder decision |
| [#17](https://github.com/rajkhemani/luxor9/pull/17) | Dubai demo decisions + Approve card UX mock | Open |
| [#14](https://github.com/rajkhemani/luxor9/pull/14) | Dubai demo: Interview Me + B2B pitch | Predecessor to #15 |
| [#16](https://github.com/rajkhemani/luxor9/pull/16) | Dependabot npm group bumps | Review separately |
| [#9](https://github.com/rajkhemani/luxor9/pull/9)–[#11](https://github.com/rajkhemani/luxor9/pull/11) | Older bootstrap / Phase 0 docs | Likely supersede/close |
