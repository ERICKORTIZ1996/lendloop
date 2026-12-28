import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import { httpAction } from "./_generated/server";
import {
  HMAC_SIGNATURE_HEADER,
  HMAC_TIMESTAMP_HEADER,
  HmacSignatureService,
} from "../src/domain/hmac";
import type { Id } from "./_generated/dataModel";

const http = httpRouter();
const hmac = new HmacSignatureService();

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

async function verifySignedRequest(
  request: Request,
  rawBody: string,
): Promise<boolean> {
  const secret = process.env.N8N_WEBHOOK_SECRET;
  const timestamp = request.headers.get(HMAC_TIMESTAMP_HEADER) ?? "";
  const signature = request.headers.get(HMAC_SIGNATURE_HEADER) ?? "";
  if (!secret) {
    return false;
  }
  return hmac.verify({ secret, timestamp, rawBody, signature });
}

http.route({
  path: "/api/n8n/overdue-loans",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const authorized = await verifySignedRequest(request, "");
    if (!authorized) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }

    const loans = await ctx.runQuery(internal.automation.listOverdueLoans, {});
    return jsonResponse({ loans });
  }),
});

http.route({
  path: "/api/n8n/reminder-status",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const rawBody = await request.text();
    const authorized = await verifySignedRequest(request, rawBody);
    if (!authorized) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawBody) as unknown;
    } catch {
      return jsonResponse({ error: "Invalid JSON body." }, 400);
    }

    if (!parsed || typeof parsed !== "object") {
      return jsonResponse({ error: "Invalid payload." }, 400);
    }

    const body = parsed as Record<string, unknown>;
    const idempotencyKey =
      typeof body.idempotencyKey === "string" ? body.idempotencyKey.trim() : "";
    const loanId = typeof body.loanId === "string" ? body.loanId : "";
    const reminderDate =
      typeof body.reminderDate === "string" ? body.reminderDate : "";
    const status = body.status === "failed" ? "failed" : body.status === "sent" ? "sent" : null;

    if (!idempotencyKey) {
      return jsonResponse({ error: "idempotencyKey is required." }, 400);
    }
    if (!loanId || !reminderDate || !status) {
      return jsonResponse({ error: "loanId, reminderDate, and status are required." }, 400);
    }

    try {
      const result = await ctx.runMutation(internal.automation.applyReminderStatus, {
        idempotencyKey,
        loanId: loanId as Id<"loanRequests">,
        reminderDate,
        status,
      });
      return jsonResponse({ ok: true, duplicate: result.duplicate });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to record reminder status.";
      return jsonResponse({ error: message }, 400);
    }
  }),
});

export default http;
