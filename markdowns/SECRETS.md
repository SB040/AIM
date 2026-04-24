# Secrets Management

This repo holds **zero `.env` files**. Secrets enter the app only through
`process.env`, injected by an explicit mechanism you pick below. Nothing on
disk ever contains a real credential.

---

## The rule

1. The backend reads secrets from `process.env` only.
   ([`backend/src/config/config.module.ts`](backend/src/config/config.module.ts) sets `ignoreEnvFile: true`.)
2. Nothing in this repo calls `dotenv.config()` — no `.env` file anywhere
   in the tree has any effect.
3. A boot-time guard ([`secrets-guard.ts`](backend/src/config/secrets-guard.ts))
   refuses to start if `JWT_*` / `DATABASE_URL` are missing or still hold
   a placeholder (`CHANGE_ME…`, `…-not-real`, unresolved `op://…`, etc.).
4. Files that ship in the repo:
   - `backend/scripts/dev-env.sh` — committable bootstrap for DEMO_MODE only
   - `backend/scripts/op.env.tpl` — committable 1Password reference file
   - `frontend/scripts/dev-env.sh`, `frontend/scripts/op.env.tpl` — same for FE
5. Files that **never** ship in the repo: anything named `.env*`. The
   repo's `.gitignore` blocks them at the root, backend, and frontend levels.

---

## Pick one — four injection paths

### Path 1 — Zero-install DEMO_MODE bootstrap (fastest)

For demoing the UI with mock data. No credentials needed.

```bash
cd backend
npm run start:dev:demo       # sources scripts/dev-env.sh, runs migrate + nest
cd ../frontend
npm run dev:demo             # sources scripts/dev-env.sh, runs next dev
```

Under the hood, `dev-env.sh` **generates an ephemeral JWT secret** on every
source (so it changes per session) and fills integration placeholders with
obvious fakes like `dev-okta-client-secret-not-real`. The secrets guard
permits placeholders for integrations in dev but still requires
`NODE_ENV=development`.

Good for: demo mode, first-boot exploration, CI smoke tests.
Not good for: hitting real Okta / Salesforce / Coupa. Use Path 2+.

---

### Path 2 — 1Password CLI (recommended for team dev)

Secrets live in 1Password. The repo holds only pointers (`op://vault/item/field`).

```bash
# One-time
brew install --cask 1password-cli     # or follow your OS's instructions
eval "$(op signin)"                   # sign in

# Per-run
cd backend
npm run migrate:op                    # op run --env-file=scripts/op.env.tpl -- migrate
npm run start:dev:op                  # same, for the server
cd ../frontend
npm run dev:op
```

Setup: create a 1Password vault (default name `Motive-Dev`), then create
items with the fields referenced in [`backend/scripts/op.env.tpl`](backend/scripts/op.env.tpl)
and [`frontend/scripts/op.env.tpl`](frontend/scripts/op.env.tpl). Adjust
the `op://` paths if you use different naming.

Good for: multi-developer teams, staging-ish local work, anyone already in
the 1Password ecosystem.

---

### Path 3 — direnv + OS keychain (Mac / Linux)

For devs who want automatic env loading when they `cd` into the repo.

```bash
brew install direnv
# Add to ~/.zshrc or ~/.bashrc:
# eval "$(direnv hook zsh)"
```

Create a local, **uncommitted** `.envrc` in the backend and frontend dirs
that pulls from your keychain (macOS `security`, Linux `secret-tool`).
Example for macOS:

```bash
# backend/.envrc  (gitignored)
export JWT_ACCESS_SECRET="$(security find-generic-password -s motive-jwt-access -w)"
export JWT_REFRESH_SECRET="$(security find-generic-password -s motive-jwt-refresh -w)"
export DATABASE_URL="$(security find-generic-password -s motive-db-url -w)"
# ...etc
```

Add each secret once:
```bash
security add-generic-password -s motive-jwt-access -a "$USER" \
  -w "$(node -e 'console.log(require("crypto").randomBytes(48).toString("base64"))')"
```

Then `cd backend && direnv allow`. After that, `npm run start:dev` just works.

Good for: Mac/Linux devs who prefer native keychain and don't want a CLI
per project.

---

### Path 4 — Cloud secret manager (recommended for staging/prod)

Fetch from **GCP Secret Manager** or **AWS Secrets Manager** at process start.
Your runtime (Cloud Run, ECS, Kubernetes external-secrets, Fly.io, Railway,
etc.) exposes them as env vars before `node` is invoked — same interface as
every other path. No code change needed.

- **GCP Cloud Run example**: `--set-secrets=JWT_ACCESS_SECRET=motive-jwt-access:latest,...`
- **AWS ECS example**: task-definition `secrets` block pulling from Secrets Manager
- **Kubernetes**: `external-secrets` operator syncing into a `Secret`, mounted as env

The app itself knows nothing about the provider. That's the point.

Good for: anything beyond one developer's laptop.

---

## Adding a new secret

1. Add validation to [`backend/src/config/config.schema.ts`](backend/src/config/config.schema.ts)
   (`Joi.string().required()` or similar).
2. Add an accessor to [`backend/src/config/config.service.ts`](backend/src/config/config.service.ts).
3. Add an entry to `backend/scripts/op.env.tpl` (for Path 2 users).
4. Add an entry to `backend/scripts/dev-env.sh` (if there's a safe fake that
   lets DEMO_MODE boot without it).
5. If the new secret is critical (like JWT), add the env var name to
   `ALWAYS_REQUIRED` in [`secrets-guard.ts`](backend/src/config/secrets-guard.ts).
   Otherwise add it to `PROD_ONLY_REQUIRED`.

---

## What is not a secret

These are safe in the client bundle:
- `NEXT_PUBLIC_API_URL`
- `NEXT_PUBLIC_DEMO_MODE`
- Okta `domain` and `client_id` (both public; `client_secret` is **not**)

If you find yourself wanting a real secret in a `NEXT_PUBLIC_*` var — stop,
and move that call to a server-side Next.js route or the backend.

---

## Rotation policy

| Secret | Rotate when |
|---|---|
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | On any suspected leak. Rotation invalidates every active session. |
| `DATABASE_URL` password | Quarterly, or on personnel changes |
| Okta `client_secret` | Per Okta's guidance (~12 months) |
| Salesforce webhook HMAC | Annually, or on any suspected webhook abuse |
| Coupa API key | Per Coupa policy |
| S3 keys | Replace with IAM role auth in production — don't rotate, eliminate |

---

## If a real secret ever lands in git

1. Rotate it immediately in the source-of-truth (1Password / secret manager).
2. Rewrite history with `git filter-repo` or BFG.
3. Force-push.
4. Assume the old value is compromised; treat any access in the window
   between leak and rotation as suspect.

Rewriting history does **not** retroactively invalidate the secret — only
rotation does.

---

## Quick reference — which command to run

| What you want | Backend command | Frontend command |
|---|---|---|
| Demo/mocks, no credentials | `npm run start:dev:demo` | `npm run dev:demo` |
| Real integrations via 1Password | `npm run start:dev:op` | `npm run dev:op` |
| Real integrations, env set by shell/direnv | `npm run start:dev` | `npm run dev` |
| Production | `node dist/main` (env set by runtime) | `next start` |
