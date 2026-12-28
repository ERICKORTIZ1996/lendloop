import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  actorFromUser,
  authorization,
  requireUser,
} from "./lib/auth";
import { listApprovedLoansForTool, loanPolicy, todayIso } from "./lib/loans";
import { toPublicToolListing } from "../src/domain/dataMinimization";
import { isToolCategory, isToolCondition } from "../src/domain/types";

const categoryValidator = v.union(
  v.literal("power-tools"),
  v.literal("garden"),
  v.literal("kitchen"),
  v.literal("camping"),
  v.literal("automotive"),
  v.literal("diy"),
  v.literal("other"),
);

const conditionValidator = v.union(
  v.literal("new"),
  v.literal("like-new"),
  v.literal("good"),
  v.literal("fair"),
);

function assertToolFields(name: string, description: string): void {
  if (name.trim().length < 2 || name.trim().length > 80) {
    throw new Error("Tool name must be between 2 and 80 characters.");
  }
  if (description.trim().length > 280) {
    throw new Error("Description must be 280 characters or fewer.");
  }
}

export const listPublicAvailable = query({
  args: {},
  handler: async (ctx) => {
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_listed", (q) => q.eq("listed", true))
      .collect();
    const today = todayIso();
    const listings = [];

    for (const tool of tools) {
      const approved = await listApprovedLoansForTool(ctx, tool._id);
      const available = loanPolicy.isAvailableOn(
        tool._id,
        today,
        approved.map((loan) => ({
          id: loan._id,
          toolId: loan.toolId,
          borrowerId: loan.borrowerId,
          ownerId: loan.ownerId,
          startDate: loan.startDate,
          endDate: loan.endDate,
          status: loan.status,
        })),
      );
      if (!available) {
        continue;
      }

      const listing = toPublicToolListing({
        _id: tool._id,
        name: tool.name,
        category: tool.category,
        description: tool.description,
        ownerId: tool.ownerId,
      });
      listings.push({
        _id: listing.id,
        name: listing.name,
        category: listing.category,
      });
    }

    return listings.sort((left, right) => left.name.localeCompare(right.name));
  },
});

export const listAll = query({
  args: {
    category: v.optional(categoryValidator),
  },
  handler: async (ctx, args) => {
    await requireUser(ctx);
    const tools = args.category
      ? await ctx.db
          .query("tools")
          .withIndex("by_category", (q) => q.eq("category", args.category!))
          .collect()
      : await ctx.db.query("tools").collect();

    const today = todayIso();
    const results = [];

    for (const tool of tools) {
      if (!tool.listed) {
        continue;
      }
      const owner = await ctx.db.get(tool.ownerId);
      const approved = await listApprovedLoansForTool(ctx, tool._id);
      const available = loanPolicy.isAvailableOn(
        tool._id,
        today,
        approved.map((loan) => ({
          id: loan._id,
          toolId: loan.toolId,
          borrowerId: loan.borrowerId,
          ownerId: loan.ownerId,
          startDate: loan.startDate,
          endDate: loan.endDate,
          status: loan.status,
        })),
      );

      results.push({
        _id: tool._id,
        name: tool.name,
        category: tool.category,
        condition: tool.condition,
        description: tool.description,
        available,
        ownerDisplayName: owner?.displayName ?? "Neighbor",
        trustedLender: owner?.trustedLender ?? false,
        ownerId: tool.ownerId,
      });
    }

    return results.sort((left, right) => left.name.localeCompare(right.name));
  },
});

export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .collect();

    return tools
      .map((tool) => ({
        _id: tool._id,
        name: tool.name,
        category: tool.category,
        condition: tool.condition,
        description: tool.description,
        listed: tool.listed,
        createdAt: tool.createdAt,
      }))
      .sort((left, right) => right.createdAt - left.createdAt);
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    category: categoryValidator,
    condition: conditionValidator,
    description: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    if (!isToolCategory(args.category) || !isToolCondition(args.condition)) {
      throw new Error("Invalid tool category or condition.");
    }
    assertToolFields(args.name, args.description);

    const now = Date.now();
    return await ctx.db.insert("tools", {
      ownerId: user._id,
      name: args.name.trim(),
      category: args.category,
      condition: args.condition,
      description: args.description.trim(),
      listed: true,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const update = mutation({
  args: {
    toolId: v.id("tools"),
    name: v.string(),
    category: categoryValidator,
    condition: conditionValidator,
    description: v.string(),
    listed: v.boolean(),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) {
      throw new Error("Tool not found.");
    }
    if (!authorization.canEditTool(actorFromUser(user), { ownerId: tool.ownerId })) {
      throw new Error("You can only edit your own tools.");
    }
    assertToolFields(args.name, args.description);

    await ctx.db.patch(tool._id, {
      name: args.name.trim(),
      category: args.category,
      condition: args.condition,
      description: args.description.trim(),
      listed: args.listed,
      updatedAt: Date.now(),
    });
  },
});

export const remove = mutation({
  args: {
    toolId: v.id("tools"),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) {
      throw new Error("Tool not found.");
    }
    if (
      !authorization.canDeleteTool(actorFromUser(user), { ownerId: tool.ownerId })
    ) {
      throw new Error("You cannot delete this tool.");
    }

    const openLoans = await ctx.db
      .query("loanRequests")
      .withIndex("by_tool", (q) => q.eq("toolId", tool._id))
      .collect();
    const blocking = openLoans.some(
      (loan) => loan.status === "pending" || loan.status === "approved",
    );
    if (blocking) {
      throw new Error("Cannot delete a tool with pending or approved loans.");
    }

    await ctx.db.delete(tool._id);
  },
});

export const listAllForAdmin = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    if (user.role !== "admin") {
      throw new Error("Admin access required.");
    }

    const tools = await ctx.db.query("tools").collect();
    const results = [];
    for (const tool of tools) {
      const owner = await ctx.db.get(tool.ownerId);
      results.push({
        _id: tool._id,
        name: tool.name,
        category: tool.category,
        ownerDisplayName: owner?.displayName ?? "Neighbor",
        listed: tool.listed,
      });
    }
    return results.sort((left, right) => left.name.localeCompare(right.name));
  },
});
