# Motive Installation Management Platform

Internal platform for managing fleet installation projects end-to-end —
Salesforce intake → vendor assignment → field completion → billing → Coupa.

- **Backend**: NestJS + PostgreSQL (`backend/`)
- **Frontend**: Next.js 14 App Router + Tailwind (`frontend/`)
- **Personas**: Admin, Project Manager (incl. IL specialisation), Partner Manager (vendor), Customer

For the full feature inventory and architecture, see [PRD.md](PRD.md), [BRD.md](BRD.md),
and the user journeys at `AIM_User_Journeys_V1 (5).html`.
For secrets management, see [SECRETS.md](SECRETS.md).

---

## Quickstart — Demo Mode (no credentials, no Postgres needed)

Demo Mode runs the **frontend against an in-browser mock handler** — every
API call is served from `frontend/src/lib/mock/handler.ts` instead of hitting
the backend. You can explore the entire UI without setting up Postgres,
Okta, or any integration.

### Prerequisites
- Node.js 20+ (`node -v`)
- npm 10+

### Run it (one terminal)

```bash
cd frontend
npm install
npm run dev:demo
```

Open http://localhost:3000 — you'll land on the login page. In Demo Mode the
"login" buttons short-circuit and load you in as one of four personas:

| Persona | Portal | What you can demo |
|---|---|---|
| **Sarah Johnson** | `/dashboard` | PM + IL: team rollup, projects, escalations, scope amendments |
| **Alex Rivera** | `/dashboard` + `/admin` | Admin tools: View As, OOO grants, snapshots, audit log |
| **Jordan Patel** | `/vendor` | Vendor: tasks, schedule, complete-install / no-show, billing submit |
| **Sam Chen** | `/portal` | Customer: projects, vehicles, documents+signing, invoices, service requests, fleet linking |

That's it — no backend running, no database. The mock handler simulates ~150ms
of latency per call so the UI feels real.

### Optional: run the backend in demo mode too

You only need this if you want to exercise the real API endpoints (e.g.
test the new V2 modules — work-orders, escalations, scope amendments,
documents, etc). Requires PostgreSQL running locally.

```bash
# Terminal 1 — Postgres (your choice; example with Docker)
docker run --name motive-pg -p 5432:5432 \
  -e POSTGRES_USER=motive -e POSTGRES_PASSWORD=motive \
  -e POSTGRES_DB=motive_platform -d postgres:16

# Terminal 2 — Backend
cd backend
npm install
npm run start:dev:demo     # generates ephemeral JWT secrets, runs migrations,
                            # seeds the V2 demo data, starts the server
```

Then in `frontend/scripts/dev-env.sh`, set `NEXT_PUBLIC_DEMO_MODE=false`
(or pass it inline) to make the frontend hit the real backend:

```bash
cd frontend
NEXT_PUBLIC_DEMO_MODE=false npm run dev
```

The seed data (see [backend/database/migrations/0023_seed_v2_demo_data.sql](backend/database/migrations/0023_seed_v2_demo_data.sql))
gives you 2 projects, 1 active escalation, 1 OOO grant, 1 scope amendment,
2 documents pending signature, 2 service requests, 1 invoice, and sample
fleet-app vehicles ready to link.

---

## What's in Demo Mode

### What works (mocked or real)
- All 4 portals navigable end-to-end
- Login as any of 4 demo personas (one click)
- Project list, work orders, vehicles, tasks, billing
- View As / impersonation flow
- OOO permission grants (create, revoke, auto-expire)
- 24h no-show escalation queue
- Scope amendments (submit, approve, apply)
- Customer documents + e-signature
- Customer invoices + line-item detail
- Customer service requests + threaded replies
- Fleet App "link from My Fleet" flow

### What does NOT work in Demo Mode
- **No real Okta / Salesforce / Coupa / SendGrid** — these are stubbed.
  Mock email "dispatch" logs to console.
- **No real Postgres** if you're frontend-only. Bringing up the backend
  unlocks real persistence and real event emission.
- **No real fleet integration** — the fleet vehicle list is seeded.

To wire up real integrations, see [SECRETS.md](SECRETS.md) for the four
supported secret-injection paths (1Password CLI, direnv + keychain, cloud
secret manager, or shell exports).

---

## Useful npm scripts

### Backend (`cd backend`)

| Script | What it does |
|---|---|
| `npm run start:dev:demo` | Sources `scripts/dev-env.sh` (ephemeral secrets), runs migrations, starts server in watch mode |
| `npm run start:dev:op` | Same but reads secrets from 1Password CLI (requires `op` installed + signed in) |
| `npm run start:dev` | Assumes env vars already exported (e.g. via direnv); fails fast if not |
| `npm run migrate:demo` | Runs migrations only, with demo env |
| `npm run migrate:op` | Runs migrations only, with 1Password env |

### Frontend (`cd frontend`)

| Script | What it does |
|---|---|
| `npm run dev:demo` | Loads mock handler, starts Next.js on port 3000 |
| `npm run dev:op` | Real backend mode, env from 1Password CLI |
| `npm run dev` | Real backend mode, env already exported |
| `npm run build` | Production build |
| `npm run type-check` | TypeScript check, no emit |

---

## Project layout

```
.
├── backend/              # NestJS API
│   ├── src/modules/      # Feature modules (one per bounded context)
│   ├── database/
│   │   ├── migrations/   # Numbered SQL migrations (0001–0023)
│   │   └── runner.ts     # Migration runner (npm run migrate)
│   └── scripts/          # dev-env.sh, op.env.tpl
├── frontend/             # Next.js App Router
│   ├── src/app/(internal)/   # Admin + PM + IL portal (/dashboard, /admin)
│   ├── src/app/(vendor)/     # Vendor portal (/vendor)
│   ├── src/app/(customer)/   # Customer portal (/portal)
│   ├── src/lib/mock/         # In-browser mock handler (Demo Mode)
│   └── scripts/              # dev-env.sh, op.env.tpl
├── PRD.md                # Product requirements
├── BRD.md                # Business requirements
├── SECRETS.md            # Secrets management (read before running real APIs)
├── DEMO_MODE.md          # Deeper notes on the mock layer
└── README.md             # You are here
```

---

## Troubleshooting

**"Refusing to start: 3 required env var(s) are missing"** — you ran
`npm run start:dev` directly without exporting env vars first. Use
`npm run start:dev:demo` for the bootstrap path.

**Frontend hits a real backend instead of mocks** — check
`NEXT_PUBLIC_DEMO_MODE=true` is set when running `next dev`. The `dev:demo`
script handles this automatically.

**Migrations fail with "relation does not exist"** — you're on a fresh DB
that hasn't run migrations. Run `npm run migrate:demo` from `backend/` first.

**Port 5001 / 3000 already in use** — set `PORT=5002` (backend) or pass
`--port 3001` (frontend) before the dev command.
