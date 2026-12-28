# ADR-001: Architecture and Security

## Status

Accepted

## Context

LendLoop needs a small full-stack architecture that a reviewer can run locally: Next.js for the UI, Clerk for identity, Convex for application data, and n8n for outbound notifications and overdue reminders. The main risks are privilege escalation, leaking owner PII on the public catalog, forged automation calls, and duplicate reminder writes.

## Decision

### Fail-closed Convex RBAC

Every authenticated Convex query and mutation resolves the caller with `ctx.auth.getUserIdentity()`. The Convex `users` record is the source of truth for `role` and `trustedLender`. Clerk JWT metadata may promote or set the role during `syncCurrentUser`, but client arguments never carry a role. `AuthorizationService` denies access when the actor is missing, the role is unknown, or ownership does not match. Admins can delete any listing, view all loans, mark loans returned, and toggle trusted lenders. Only the tool owner can approve or reject a request.

### Bidirectional HMAC-SHA256 and anti-replay

Convex signs outbound n8n webhooks with `HmacSignatureService`. n8n signs inbound Convex HTTP calls the same way. The canonical payload is `${timestamp}.${rawBody}`. Verification uses a constant-time comparison and rejects timestamps outside a five-minute window. Missing secrets, headers, or signatures fail closed with HTTP 401.

### Idempotent n8n write-backs

The overdue reminder workflow writes status back with `idempotencyKey = overdue:<loanId>:<YYYY-MM-DD>`. Convex stores that key in `idempotencyKeys` and returns success on duplicates without incrementing `reminderCount` again. Each accepted write also appends an `automationEvents` row so the UI can show reminder history.

### Data minimization

`listPublicAvailable` and the n8n mappers project the smallest useful payload. Public listings never include owner IDs, names, emails, or descriptions. Overdue records expose a borrower handle rather than an email address.

## Consequences

Reviewers can reason about security from a small set of pure functions and server helpers. Local setup still requires Clerk, Convex, and n8n secrets, but CI can typecheck, lint, test, and build without live credentials. Production should add secret rotation, pagination, and dedicated notification providers.
