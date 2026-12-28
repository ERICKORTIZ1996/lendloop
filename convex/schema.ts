import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const toolCategory = v.union(
  v.literal("power-tools"),
  v.literal("garden"),
  v.literal("kitchen"),
  v.literal("camping"),
  v.literal("automotive"),
  v.literal("diy"),
  v.literal("other"),
);

const toolCondition = v.union(
  v.literal("new"),
  v.literal("like-new"),
  v.literal("good"),
  v.literal("fair"),
);

const loanStatus = v.union(
  v.literal("pending"),
  v.literal("approved"),
  v.literal("rejected"),
  v.literal("returned"),
);

const userRole = v.union(v.literal("user"), v.literal("admin"));

const automationEventType = v.union(
  v.literal("request-notification"),
  v.literal("loan-approved"),
  v.literal("loan-rejected"),
  v.literal("loan-returned"),
  v.literal("overdue-reminder"),
);

const automationEventStatus = v.union(v.literal("success"), v.literal("error"));

export default defineSchema({
  users: defineTable({
    clerkId: v.string(),
    tokenIdentifier: v.string(),
    displayName: v.string(),
    handle: v.string(),
    role: userRole,
    trustedLender: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_clerkId", ["clerkId"])
    .index("by_tokenIdentifier", ["tokenIdentifier"])
    .index("by_role", ["role"]),

  tools: defineTable({
    ownerId: v.id("users"),
    name: v.string(),
    category: toolCategory,
    condition: toolCondition,
    description: v.string(),
    listed: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_owner", ["ownerId"])
    .index("by_category", ["category"])
    .index("by_listed", ["listed"]),

  loanRequests: defineTable({
    toolId: v.id("tools"),
    borrowerId: v.id("users"),
    ownerId: v.id("users"),
    startDate: v.string(),
    endDate: v.string(),
    status: loanStatus,
    reminderCount: v.number(),
    lastReminderAt: v.optional(v.number()),
    lastReminderStatus: v.optional(
      v.union(v.literal("sent"), v.literal("failed")),
    ),
    createdAt: v.number(),
    decidedAt: v.optional(v.number()),
    returnedAt: v.optional(v.number()),
  })
    .index("by_borrower", ["borrowerId"])
    .index("by_owner", ["ownerId"])
    .index("by_tool", ["toolId"])
    .index("by_status", ["status"])
    .index("by_tool_and_status", ["toolId", "status"]),

  automationEvents: defineTable({
    loanRequestId: v.id("loanRequests"),
    eventType: automationEventType,
    status: automationEventStatus,
    message: v.string(),
    createdAt: v.number(),
  }).index("by_loanRequest", ["loanRequestId"]),

  idempotencyKeys: defineTable({
    key: v.string(),
    loanRequestId: v.id("loanRequests"),
    createdAt: v.number(),
  }).index("by_key", ["key"]),
});
