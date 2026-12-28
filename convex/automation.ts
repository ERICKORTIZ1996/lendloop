import { v } from "convex/values";
import { internal } from "./_generated/api";
import {
  internalAction,
  internalMutation,
  internalQuery,
} from "./_generated/server";
import { toN8nWebhookPayload, toOverdueLoanRecord } from "../src/domain/dataMinimization";
import {
  HMAC_SIGNATURE_HEADER,
  HMAC_TIMESTAMP_HEADER,
  HmacSignatureService,
} from "../src/domain/hmac";
import { loanPolicy, todayIso } from "./lib/loans";

const hmac = new HmacSignatureService();

const eventTypeValidator = v.union(
  v.literal("request-notification"),
  v.literal("loan-approved"),
  v.literal("loan-rejected"),
  v.literal("loan-returned"),
  v.literal("overdue-reminder"),
);

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export const getNotificationContext = internalQuery({
  args: { loanRequestId: v.id("loanRequests") },
  handler: async (ctx, args) => {
    const loan = await ctx.db.get(args.loanRequestId);
    if (!loan) {
      return null;
    }
    const tool = await ctx.db.get(loan.toolId);
    return {
      loanId: loan._id,
      toolName: tool?.name ?? "Unknown tool",
      startDate: loan.startDate,
      endDate: loan.endDate,
      status: loan.status,
    };
  },
});

export const recordAutomationEvent = internalMutation({
  args: {
    loanRequestId: v.id("loanRequests"),
    eventType: eventTypeValidator,
    status: v.union(v.literal("success"), v.literal("error")),
    message: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("automationEvents", {
      loanRequestId: args.loanRequestId,
      eventType: args.eventType,
      status: args.status,
      message: args.message,
      createdAt: Date.now(),
    });
  },
});

export const notifyRequestEvent = internalAction({
  args: {
    loanRequestId: v.id("loanRequests"),
    eventType: eventTypeValidator,
  },
  handler: async (ctx, args) => {
    const context = await ctx.runQuery(internal.automation.getNotificationContext, {
      loanRequestId: args.loanRequestId,
    });

    if (!context) {
      return;
    }

    const secret = process.env.N8N_WEBHOOK_SECRET;
    const webhookUrl = process.env.N8N_REQUEST_WEBHOOK_URL;

    if (!secret || !webhookUrl) {
      await ctx.runMutation(internal.automation.recordAutomationEvent, {
        loanRequestId: args.loanRequestId,
        eventType: args.eventType,
        status: "error",
        message: "Notification skipped: n8n webhook is not configured.",
      });
      return;
    }

    const payload = toN8nWebhookPayload({
      eventType: args.eventType,
      loanId: context.loanId,
      toolName: context.toolName,
      startDate: context.startDate,
      endDate: context.endDate,
      status: context.status,
    });
    const rawBody = JSON.stringify(payload);

    let lastError = "Unknown notification error.";
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const timestamp = Date.now().toString();
        const signature = await hmac.sign(secret, timestamp, rawBody);
        const response = await fetch(webhookUrl, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            [HMAC_TIMESTAMP_HEADER]: timestamp,
            [HMAC_SIGNATURE_HEADER]: signature,
          },
          body: rawBody,
        });

        if (!response.ok) {
          throw new Error(`n8n responded with HTTP ${response.status}.`);
        }

        await ctx.runMutation(internal.automation.recordAutomationEvent, {
          loanRequestId: args.loanRequestId,
          eventType: args.eventType,
          status: "success",
          message: "Notification sent.",
        });
        return;
      } catch (error) {
        lastError =
          error instanceof Error ? error.message : "Notification request failed.";
        if (attempt < 2) {
          await sleep(250 * 2 ** attempt);
        }
      }
    }

    await ctx.runMutation(internal.automation.recordAutomationEvent, {
      loanRequestId: args.loanRequestId,
      eventType: args.eventType,
      status: "error",
      message: `Notification failed: ${lastError}`,
    });
  },
});

export const listOverdueLoans = internalQuery({
  args: {},
  handler: async (ctx) => {
    const today = todayIso();
    const approved = await ctx.db
      .query("loanRequests")
      .withIndex("by_status", (q) => q.eq("status", "approved"))
      .collect();

    const records = [];
    for (const loan of approved) {
      if (!loanPolicy.isOverdue(loan, today)) {
        continue;
      }
      const tool = await ctx.db.get(loan.toolId);
      const borrower = await ctx.db.get(loan.borrowerId);
      records.push(
        toOverdueLoanRecord({
          loanId: loan._id,
          toolName: tool?.name ?? "Unknown tool",
          dueDate: loan.endDate,
          daysOverdue: loanPolicy.daysOverdue(loan.endDate, today),
          borrowerHandle: borrower?.handle ?? "neighbor",
          reminderCount: loan.reminderCount,
        }),
      );
    }

    return records;
  },
});

export const applyReminderStatus = internalMutation({
  args: {
    idempotencyKey: v.string(),
    loanId: v.id("loanRequests"),
    reminderDate: v.string(),
    status: v.union(v.literal("sent"), v.literal("failed")),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("idempotencyKeys")
      .withIndex("by_key", (q) => q.eq("key", args.idempotencyKey))
      .unique();

    if (existing) {
      return { duplicate: true, loanId: existing.loanRequestId };
    }

    const loan = await ctx.db.get(args.loanId);
    if (!loan) {
      throw new Error("Loan request not found.");
    }

    loanPolicy.validateDateRange(args.reminderDate, args.reminderDate);

    const now = Date.now();
    await ctx.db.insert("idempotencyKeys", {
      key: args.idempotencyKey,
      loanRequestId: loan._id,
      createdAt: now,
    });

    await ctx.db.patch(loan._id, {
      reminderCount:
        args.status === "sent" ? loan.reminderCount + 1 : loan.reminderCount,
      lastReminderAt: now,
      lastReminderStatus: args.status,
    });

    await ctx.db.insert("automationEvents", {
      loanRequestId: loan._id,
      eventType: "overdue-reminder",
      status: args.status === "sent" ? "success" : "error",
      message:
        args.status === "sent"
          ? "Overdue reminder sent."
          : "Overdue reminder failed.",
      createdAt: now,
    });

    return { duplicate: false, loanId: loan._id };
  },
});
