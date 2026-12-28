import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  actorFromUser,
  authorization,
  requireAdmin,
  requireIdentity,
  requireUser,
  syncUserRecord,
} from "./lib/auth";

export const syncCurrentUser = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await requireIdentity(ctx);
    const userId = await syncUserRecord(ctx, identity);
    const user = await ctx.db.get(userId);
    if (!user) {
      throw new Error("Failed to sync the current user.");
    }
    return {
      _id: user._id,
      displayName: user.displayName,
      handle: user.handle,
      role: user.role,
      trustedLender: user.trustedLender,
    };
  },
});

export const current = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return null;
    }
    const user = await ctx.db
      .query("users")
      .withIndex("by_tokenIdentifier", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier),
      )
      .unique();
    if (!user) {
      return null;
    }
    return {
      _id: user._id,
      displayName: user.displayName,
      handle: user.handle,
      role: user.role,
      trustedLender: user.trustedLender,
    };
  },
});

export const listLenders = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const users = await ctx.db.query("users").collect();
    return users
      .map((user) => ({
        _id: user._id,
        displayName: user.displayName,
        handle: user.handle,
        role: user.role,
        trustedLender: user.trustedLender,
      }))
      .sort((left, right) => left.displayName.localeCompare(right.displayName));
  },
});

export const setTrustedLender = mutation({
  args: {
    userId: v.id("users"),
    trustedLender: v.boolean(),
  },
  handler: async (ctx, args) => {
    const admin = await requireUser(ctx);
    if (!authorization.canToggleTrustedLender(actorFromUser(admin))) {
      throw new Error("Only admins can update trusted lender status.");
    }

    const target = await ctx.db.get(args.userId);
    if (!target) {
      throw new Error("User not found.");
    }

    await ctx.db.patch(target._id, {
      trustedLender: args.trustedLender,
      updatedAt: Date.now(),
    });
  },
});
