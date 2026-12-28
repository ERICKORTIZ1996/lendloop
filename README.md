# LendLoop

LendLoop is a neighborhood tool-lending app. Neighbors can browse a public catalog, sign in to list tools, request loans, and follow the automation trail when n8n sends notifications or overdue reminders.

**Borrow what you need. Lend what you don't.**

## Architecture

```mermaid
flowchart LR
  Browser[Next.js App Router] -->|Clerk session| Clerk[Clerk]
  Browser -->|queries and mutations| Convex[Convex]
  Clerk -->|JWT| Convex
  Convex -->|HMAC signed webhook| N8N[n8n]
  N8N -->|HMAC GET overdue loans| Convex
  N8N -->|HMAC POST reminder status| Convex
  Domain[src/domain] --> Convex
  Domain --> Tests[Vitest]
```

The pure domain layer in `src/domain` owns loan policy, fail-closed RBAC, HMAC signing, and data minimization. Convex enforces those rules on the server. The Next.js UI never decides authorization on its own.

## Folder structure

```text
src/domain/          Framework-agnostic services and value objects
src/app/             Public landing page and authenticated routes
src/components/      UI building blocks
convex/              Schema, queries, mutations, actions, HTTP endpoints
n8n/workflows/       Importable n8n workflow JSON
docs/                Architecture decision records
scripts/check-n8n.mjs
```

## Local setup

1. Install dependencies:

```bash
npm install
```

2. Copy environment placeholders and fill in your own values:

```bash
cp .env.example .env.local
```

3. Create a Clerk application, activate the Convex integration, and add a JWT claim named `role` from `user.public_metadata.role` if you want Clerk to promote admins.

4. Start Convex and set the Clerk issuer on the deployment:

```bash
npx convex dev
npx convex env set CLERK_JWT_ISSUER_DOMAIN https://your-app.clerk.accounts.dev
npx convex env set N8N_WEBHOOK_SECRET your-long-random-secret
npx convex env set N8N_REQUEST_WEBHOOK_URL http://host.docker.internal:5678/webhook/lendloop-request-notification
```

5. Start the Next.js app:

```bash
npm run dev
```

6. Start n8n and import the workflows:

```bash
docker compose up -d
```

Open `http://localhost:5678`, import the three files in `n8n/workflows/`, publish the error handler first, then attach it as the error workflow for the other two if n8n asks for a workflow ID after import.

If Clerk or Convex keys are missing, the app still builds and shows a setup banner.

## Environment variables

| Variable | Where | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Next.js | Clerk browser key |
| `CLERK_SECRET_KEY` | Next.js | Clerk server key |
| `NEXT_PUBLIC_CONVEX_URL` | Next.js | Convex client URL |
| `CONVEX_SITE_URL` | n8n | Convex HTTP actions URL (`.convex.site`) |
| `CLERK_JWT_ISSUER_DOMAIN` | Convex | Clerk issuer used by `convex/auth.config.ts` |
| `N8N_WEBHOOK_SECRET` | Convex + n8n | Shared HMAC-SHA256 secret |
| `N8N_REQUEST_WEBHOOK_URL` | Convex | Outbound request-notification webhook |
| `N8N_ENCRYPTION_KEY` | n8n | Local n8n encryption key |
| `N8N_NOTIFY_WEBHOOK_URL` | n8n | Optional Slack/Discord/email relay |
| `N8N_ERROR_ALERT_WEBHOOK_URL` | n8n | Optional failure alert relay |

Never commit real values. `.env*` is ignored except `.env.example`.

## Security and data minimization

- Public tool listings return only `_id`, `name`, and `category`.
- Role is read from the Convex `users` record and trusted Clerk JWT metadata, never from client arguments.
- Authorization fails closed: missing identity, unknown role, or missing ownership denies the action.
- Convex and n8n authenticate each other with HMAC-SHA256 over `${timestamp}.${rawBody}` and a five-minute replay window.
- Reminder write-backs require an idempotency key (`overdue:<loanId>:<YYYY-MM-DD>`).
- Automation success and failure are both recorded on the loan timeline.

## Scripts

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run check:n8n
```

## What I Would Change for Production

- Store n8n credentials in the n8n credential store instead of reading `$env` inside Code nodes.
- Add Clerk webhooks for user deletion and email-verified display names.
- Paginate loan and tool queries and add rate limits on `requestLoan`.
- Move HMAC secrets into a managed secret store and rotate them with dual-key verification.
- Add end-to-end tests against a Convex preview deployment and a disposable n8n instance.
- Replace the optional generic notify webhook with dedicated Slack, email, or Discord nodes per environment.
