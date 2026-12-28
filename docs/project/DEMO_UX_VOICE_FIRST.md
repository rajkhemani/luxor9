# Dubai demo UX — voice + chat (D-011 family)

**Target experience.** The current `/dubai-demo` preview uses synthetic fixtures and a simulated voice brief. The live read and cloud integration are pending. Use `/chat` to test the interview and blueprint decision.

## What the demo should feel like

1. **Voice and chat both work** — the customer can speak or type. The experience must feel excellent either way.
2. **Real cloud backend for the customer pitch** — do **not** use Control Tower in-memory demo mode. Point Tower at the **deployed** FastAPI URL. Local FastAPI + Postgres is rehearsal only.
3. **Interview Me first** — the agent asks clarifying questions before it builds a plan.
4. **Answer + one automation card** — after evidence work, show an evidence-based answer and **exactly one** automation card with **exactly one** Approve button.
5. **Approve = read-only live API call (D-012, option 1)** — pressing Approve triggers a **read-only live call** that returns **real data for display only** on the card. That proves the system connects to a live backend and works — **without sending anything real** outward.

## Evidence honesty

Until live research adapters (L9-013) ship, research fixtures are **synthetic**. Presenters must say so. Claims from those fixtures are marked **UNVERIFIED** — never sell them as verified Dubai market facts.

## Constraints that stay true

| Topic | Rule |
|---|---|
| Customer | Dubai real-estate developers |
| Story | Market-to-launch intelligence |
| Database | PostgreSQL is the system of record (Compose/cloud — not silent SQLite for the pitch story) |
| Approve proof | Read-only live call → real data **for display only** (D-012 option 1) |
| Outbound send | None — no CRM/ERP write, no paid ads, no blast |
| Phase 00 | Good enough for demos; formal sign-off comes later (D-013) |

## Interactive preview (mock — no cloud)

Control Tower route **`/dubai-demo`** walks the intended experience end to end against the in-memory `demo-store`:

speak/type → Interview Me → evidence → **one** campaign draft card → **Approve** → mock D-012 read-only payload **for display only**.

This is a UX preview. It does **not** call the real cloud backend and does **not** replace L9-DEMO-APPROVE-LIVE wiring.

## Acceptance checklist (demo day)

- [ ] Voice input works; chat input also works
- [ ] Interview Me questions run before the plan (in Chat)
- [ ] Evidence shown with **UNVERIFIED** / synthetic honesty
- [ ] Exactly one automation card + one Approve button
- [ ] Approve runs a **read-only live** API call and shows real data on the card
- [ ] Customer pitch uses **cloud** API URL; in-memory Tower mode is off
