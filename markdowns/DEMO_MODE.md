# Demo Mode Setup

Run the platform locally without a database or external services. All data is served from an in-memory mock layer with realistic seed data.

## Quick Start

```bash
# 1. Clone the repo
git clone <repo-url> && cd Motive-Installation-Management-Platform

# 2. Install dependencies
cd frontend && npm install && cd ..
cd backend && npm install && cd ..

# 3. Set up environment files

# Frontend — enables demo mode
cp frontend/.env.local.example frontend/.env.local

# Backend — provides placeholder config (optional for demo-only usage)
cp backend/.env.example backend/.env

# 4. Start the frontend
cd frontend && npm run dev
```

Open [http://localhost:3000/login](http://localhost:3000/login) and select a demo persona.

## Demo Accounts

| Persona | Name | Role | Landing Page |
|---|---|---|---|
| Project Manager | Sarah Johnson | Operations Manager | `/dashboard` |
| System Admin | Alex Rivera | Super Admin | `/dashboard` |
| Vendor Manager | Jordan Patel | FleetInstalls Pro | `/vendor/projects` |
| Customer / Fleet Owner | Sam Chen | Acme Logistics | `/portal/overview` |

## What Demo Mode Does

- **Bypasses all authentication** (Okta SSO, JWT, session cookies)
- **Intercepts all API calls** and returns mock data — no backend server required
- **Simulates network latency** (150-350ms) for realistic UX
- **Supports all features**: pagination, filtering, search, CRUD operations

## Key Environment Variables

| Variable | File | Value |
|---|---|---|
| `NEXT_PUBLIC_DEMO_MODE` | `frontend/.env.local` | `true` |
| `NEXT_PUBLIC_API_URL` | `frontend/.env.local` | `http://localhost:5001` |

## How It Works

1. `NEXT_PUBLIC_DEMO_MODE=true` activates three things:
   - **Login page** shows demo persona buttons instead of SSO-only
   - **Middleware** (`src/middleware.ts`) skips all auth/session checks
   - **API client** (`src/lib/api/client.ts`) intercepts requests and routes them to the mock handler

2. Mock data lives in:
   - `src/lib/mock/seed-data.ts` — all entities (users, projects, vehicles, tasks, vendors, billing, etc.)
   - `src/lib/mock/handler.ts` — route matching and response shaping

3. Selected persona is stored in `localStorage` as `demo_persona`

## Seed Data Included

- 4 demo users with role assignments
- 8 projects across 3 customers (Acme, Summit, Pacific Freight)
- 40 vehicles with VINs and location data
- 40 tasks with mixed statuses and completion data
- 5 vendors with pricing and 8 technicians
- 6 billing summaries (draft, submitted, approved, synced, rejected)
- 10 audit log entries
- 14 messages across project threads
- Full RBAC role/permission catalog
- Dashboard statistics and KPIs

## Running with the Backend (Optional)

If you also want the backend running (for non-demo features):

```bash
cd backend
cp .env.example .env    # Edit DATABASE_URL if you have a local Postgres
npm run start:dev       # Starts on port 5001
```

Note: macOS Monterey+ uses port 5000 for AirPlay Receiver. The backend defaults to port 5001.

## Troubleshooting

| Issue | Fix |
|---|---|
| Demo accounts not visible on login page | Ensure `NEXT_PUBLIC_DEMO_MODE=true` is in `frontend/.env.local` and restart the dev server |
| Pages load but show no data | Restart the frontend dev server (`Ctrl+C` then `npm run dev`) — env vars are inlined at compile time |
| Port 3000 in use | `lsof -ti :3000 \| xargs kill -9` then restart |
| Port 5001 in use (backend) | `lsof -ti :5001 \| xargs kill -9` then restart |
