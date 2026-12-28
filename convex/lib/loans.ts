import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { LoanPolicyService, type LoanSnapshot } from "../../src/domain/loanPolicy";
import type { AutomationEventType } from "../../src/domain/types";

type DbCtx = QueryCtx | MutationCtx;

export const loanPolicy = new LoanPolicyService();

export function todayIso(nowMs: number = Date.now()): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

export function toLoanSnapshot(loan: Doc<"loanRequests">): LoanSnapshot {
  return {
    id: loan._id,
    toolId: loan.toolId,
    borrowerId: loan.borrowerId,
    ownerId: loan.ownerId,
    startDate: loan.startDate,
    endDate: loan.endDate,
    status: loan.status,
  };
}

export async function listApprovedLoansForTool(
  ctx: DbCtx,
  toolId: Id<"tools">,
): Promise<Doc<"loanRequests">[]> {
  return await ctx.db
    .query("loanRequests")
    .withIndex("by_tool_and_status", (q) =>
      q.eq("toolId", toolId).eq("status", "approved"),
    )
    .collect();
}

export async function recentAutomationEvents(
  ctx: DbCtx,
  loanRequestId: Id<"loanRequests">,
  limit = 5,
) {
  const events = await ctx.db
    .query("automationEvents")
    .withIndex("by_loanRequest", (q) => q.eq("loanRequestId", loanRequestId))
    .collect();

  return events
    .sort((left, right) => right.createdAt - left.createdAt)
    .slice(0, limit)
    .map((event) => ({
      _id: event._id,
      eventType: event.eventType,
      status: event.status,
      message: event.message,
      createdAt: event.createdAt,
    }));
}

export async function enrichLoan(ctx: DbCtx, loan: Doc<"loanRequests">) {
  const [tool, borrower, owner, automationEvents] = await Promise.all([
    ctx.db.get(loan.toolId),
    ctx.db.get(loan.borrowerId),
    ctx.db.get(loan.ownerId),
    recentAutomationEvents(ctx, loan._id),
  ]);

  return {
    _id: loan._id,
    toolId: loan.toolId,
    toolName: tool?.name ?? "Unknown tool",
    category: tool?.category ?? "other",
    borrowerId: loan.borrowerId,
    borrowerName: borrower?.displayName ?? "Neighbor",
    ownerId: loan.ownerId,
    ownerName: owner?.displayName ?? "Neighbor",
    startDate: loan.startDate,
    endDate: loan.endDate,
    status: loan.status,
    reminderCount: loan.reminderCount,
    lastReminderAt: loan.lastReminderAt ?? null,
    lastReminderStatus: loan.lastReminderStatus ?? null,
    createdAt: loan.createdAt,
    decidedAt: loan.decidedAt ?? null,
    returnedAt: loan.returnedAt ?? null,
    overdue: loanPolicy.isOverdue(loan, todayIso()),
    automationEvents,
  };
}

export function eventTypeForStatus(
  status: "pending" | "approved" | "rejected" | "returned",
): AutomationEventType {
  switch (status) {
    case "pending":
      return "request-notification";
    case "approved":
      return "loan-approved";
    case "rejected":
      return "loan-rejected";
    case "returned":
      return "loan-returned";
  }
}
