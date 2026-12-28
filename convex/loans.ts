import { v } from "convex/values";
import { internal } from "./_generated/api";
import { mutation, query, type MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import {
  actorFromUser,
  authorization,
  requireAdmin,
  requireUser,
} from "./lib/auth";
import {
  enrichLoan,
  eventTypeForStatus,
  listApprovedLoansForTool,
  loanPolicy,
  toLoanSnapshot,
} from "./lib/loans";

export const requestLoan = mutation({
  args: {
    toolId: v.id("tools"),
    startDate: v.string(),
    endDate: v.string(),
  },
  handler: async (ctx, args) => {
    const borrower = await requireUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool || !tool.listed) {
      throw new Error("Tool is not available.");
    }

    const range = loanPolicy.validateDateRange(args.startDate, args.endDate);
    loanPolicy.assertNotSelfBorrow(borrower._id, tool.ownerId);

    const approved = await listApprovedLoansForTool(ctx, tool._id);
    loanPolicy.assertNoOverlappingApprovedLoan(
      range,
      approved.map(toLoanSnapshot),
      tool._id,
    );

    const loanId = await ctx.db.insert("loanRequests", {
      toolId: tool._id,
      borrowerId: borrower._id,
      ownerId: tool.ownerId,
      startDate: range.startDate,
      endDate: range.endDate,
      status: "pending",
      reminderCount: 0,
      createdAt: Date.now(),
    });

    await ctx.scheduler.runAfter(0, internal.automation.notifyRequestEvent, {
      loanRequestId: loanId,
      eventType: "request-notification",
    });

    return loanId;
  },
});

async function decideLoan(
  ctx: MutationCtx,
  loanId: Id<"loanRequests">,
  nextStatus: "approved" | "rejected",
) {
  const user = await requireUser(ctx);
  const loan = await ctx.db.get(loanId);
  if (!loan) {
    throw new Error("Loan request not found.");
  }
  if (
    !authorization.canDecideLoanRequest(actorFromUser(user), {
      ownerId: loan.ownerId,
      borrowerId: loan.borrowerId,
    })
  ) {
    throw new Error("Only the tool owner can decide this request.");
  }

  loanPolicy.assertTransition(loan.status, nextStatus);

  if (nextStatus === "approved") {
    const approved = await listApprovedLoansForTool(ctx, loan.toolId);
    loanPolicy.assertNoOverlappingApprovedLoan(
      { startDate: loan.startDate, endDate: loan.endDate },
      approved.map(toLoanSnapshot),
      loan.toolId,
      loan._id,
    );
  }

  await ctx.db.patch(loan._id, {
    status: nextStatus,
    decidedAt: Date.now(),
  });

  await ctx.scheduler.runAfter(0, internal.automation.notifyRequestEvent, {
    loanRequestId: loan._id,
    eventType: eventTypeForStatus(nextStatus),
  });
}

export const approveLoan = mutation({
  args: { loanId: v.id("loanRequests") },
  handler: async (ctx, args) => {
    await decideLoan(ctx, args.loanId, "approved");
  },
});

export const rejectLoan = mutation({
  args: { loanId: v.id("loanRequests") },
  handler: async (ctx, args) => {
    await decideLoan(ctx, args.loanId, "rejected");
  },
});

export const markReturned = mutation({
  args: { loanId: v.id("loanRequests") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const loan = await ctx.db.get(args.loanId);
    if (!loan) {
      throw new Error("Loan request not found.");
    }
    if (
      !authorization.canMarkLoanReturned(actorFromUser(user), {
        ownerId: loan.ownerId,
        borrowerId: loan.borrowerId,
      })
    ) {
      throw new Error("Only the tool owner or an admin can mark this loan returned.");
    }

    loanPolicy.assertTransition(loan.status, "returned");
    await ctx.db.patch(loan._id, {
      status: "returned",
      returnedAt: Date.now(),
    });

    await ctx.scheduler.runAfter(0, internal.automation.notifyRequestEvent, {
      loanRequestId: loan._id,
      eventType: "loan-returned",
    });
  },
});

export const listMyRequests = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const loans = await ctx.db
      .query("loanRequests")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", user._id))
      .collect();
    const enriched = await Promise.all(loans.map((loan) => enrichLoan(ctx, loan)));
    return enriched.sort((left, right) => right.createdAt - left.createdAt);
  },
});

export const listIncomingRequests = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const loans = await ctx.db
      .query("loanRequests")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .collect();
    const enriched = await Promise.all(loans.map((loan) => enrichLoan(ctx, loan)));
    return enriched.sort((left, right) => right.createdAt - left.createdAt);
  },
});

export const listAllLoans = query({
  args: {},
  handler: async (ctx) => {
    const admin = await requireAdmin(ctx);
    if (!authorization.canViewAllLoans(actorFromUser(admin))) {
      throw new Error("Admin access required.");
    }
    const loans = await ctx.db.query("loanRequests").collect();
    const enriched = await Promise.all(loans.map((loan) => enrichLoan(ctx, loan)));
    return enriched.sort((left, right) => right.createdAt - left.createdAt);
  },
});
