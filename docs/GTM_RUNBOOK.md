# Dubai demo runbook

Use `/chat` to rehearse the interview and blueprint decision with a synthetic brief. Use `/dubai-demo` for a standalone preview of the proposed approval card. Its read-only response comes from local fixtures.

## Thin stack

| Surface | Path | Port |
|---|---|---|
| API (required for Dubai pitch) | `apps/api` | 8000 |
| Web Control Tower | `apps/control-tower` | 3000 |
| Mobile (iOS/Android) | `apps/mobile` | device/emulator |

## A) Rehearse the decision

1. Open `/chat` and type “Market-to-launch intelligence for a Dubai Creek Harbour residential tower, AED 2.5–6M, Q2.”
2. Answer the interview questions and review the restatement. Refine it or confirm your intent.
3. Review the proposed blueprint. Decline to end the workflow or approve to run the sandbox specialists.
4. Show the workflow evidence and point out the unsupported forecast. The research uses synthetic fixtures.
5. Open `/dubai-demo` separately to rehearse the display-only approval card with a sample brief. The preview simulates the response and sends nothing.

The customer demo target in `docs/project/DEMO_UX_VOICE_FIRST.md` requires a verified cloud backend and a separate live read integration.

## B) Local rehearsal (real FastAPI + Postgres — not in-memory Tower)

```bash
make compose-up                                   # Postgres
# Set DATABASE_URL to the Compose Postgres URL from .env.example / compose file
make api-install && make api-dev                  # terminal 1
make ui-install && make ui-dev                    # terminal 2 → defaults to http://127.0.0.1:8000
```

Optional one-click seed (rehearsal only; skips Interview Me):

```bash
curl -s -X POST http://127.0.0.1:8000/api/v1/demo/run \
  -H 'X-Demo-User: user_demo_admin' -H 'Content-Type: application/json'
```

**Do not retry** `demo/run` if the first call may have succeeded — each retry creates another workflow/approval and breaks the “one card” demo. If extras appear, clear them before presenting.

## Production-ish deploy (Docker)

```bash
export POSTGRES_PASSWORD='replace-me'
export NEXT_PUBLIC_API_BASE_URL='https://api.your-domain.com'
export API_CORS_ORIGINS='https://app.your-domain.com'
docker compose -f infrastructure/docker-compose.prod.yml up -d --build
```

Hardening before first external pilot:

- [ ] Set `ENVIRONMENT=production`
- [ ] Configure Clerk JWKS (demo auth is off in production)
- [ ] Upgrade Clerk Pro + MFA before consequential human approvers
- [ ] Change Postgres password; backups on
- [ ] TLS termination (Render/Fly/Cloudflare/nginx)
- [ ] Confirm Approve’s read-only live call is Trust-logged and demo-safe

## Mobile for hallway rehearsal

Mac + Xcode required for iPhone. See `docs/MOBILE.md` (legacy path noted there). Prefer the voice+chat web flow in `DEMO_UX_VOICE_FIRST.md` for the Dubai pitch.

```bash
cd apps/mobile
flutter run -d ios --dart-define=API_BASE_URL=http://<your-lan-ip>:8000
```

## What not to claim in GTM

- Synthetic research as real Dubai market evidence (say **UNVERIFIED** / fixture)
- Live CRM or ERP **writes**
- Real paid ad spend
- Guaranteed ROI
- Full C-suite executives (CMO pack only; others are roadmap stubs)
- Production Clerk SSO until JWKS path is finished
