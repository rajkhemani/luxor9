# Claims under verification (from docs/project/MASTER_STATUS.md)

## Claim A (falsifiable)
On current `main` (ad75843), `make api-test` reports exactly 16 passed tests.

Threshold: pass count == 16.

## Claim B (falsifiable)
On current `main`, with API running locally:
- GET /health (or documented health path) returns HTTP 200
- AG-UI status endpoint responds HTTP 200

## Claim C (falsifiable)
On current `main`, Control Tower `npm run typecheck` (tsc --noEmit) exits 0 with no errors.

Baseline: MASTER_STATUS.md assertions dated 2026-11-10.
Treatment: fresh local re-run on tip of main.
