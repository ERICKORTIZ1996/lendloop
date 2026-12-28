import type { UserIdentity } from "convex/server";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { AuthorizationService, type Actor } from "../../src/domain/authorization";
import { isUserRole, type UserRole } from "../../src/domain/types";

type AuthCtx = QueryCtx | MutationCtx;

export const authorization = new AuthorizationService();

export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthError";
  }
}

export async function requireIdentity(ctx: AuthCtx): Promise<UserIdentity> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new AuthError("Authentication required.");
  }
  return identity;
}

export function readRoleClaim(identity: UserIdentity): UserRole | null {
  const candidates: unknown[] = [
    identity.role,
    identity["metadata.role"],
    identity.publicMetadataRole,
  ];

  for (const candidate of candidates) {
    if (typeof candidate === "string" && isUserRole(candidate)) {
      return candidate;
    }
  }

  return null;
}

export function displayNameFromIdentity(identity: UserIdentity): string {
  const name = identity.name?.trim();
  if (name) {
    return name;
  }
  const given = identity.givenName?.trim() ?? "";
  const family = identity.familyName?.trim() ?? "";
  const combined = `${given} ${family}`.trim();
  if (combined) {
    return combined;
  }
  return "Neighbor";
}

export function handleFromIdentity(identity: UserIdentity): string {
  const nickname = identity.nickname?.trim();
  if (nickname) {
    return nickname.slice(0, 32);
  }
  const display = displayNameFromIdentity(identity)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return display || "neighbor";
}

export async function getUserByIdentity(
  ctx: AuthCtx,
  identity: UserIdentity,
): Promise<Doc<"users"> | null> {
  const byToken = await ctx.db
    .query("users")
    .withIndex("by_tokenIdentifier", (q) =>
      q.eq("tokenIdentifier", identity.tokenIdentifier),
    )
    .unique();
  if (byToken) {
    return byToken;
  }

  return await ctx.db
    .query("users")
    .withIndex("by_clerkId", (q) => q.eq("clerkId", identity.subject))
    .unique();
}

export async function requireUser(ctx: AuthCtx): Promise<Doc<"users">> {
  const identity = await requireIdentity(ctx);
  const user = await getUserByIdentity(ctx, identity);
  if (!user) {
    throw new AuthError("User profile is not synced.");
  }
  return user;
}

export function actorFromUser(user: Doc<"users">): Actor {
  return { userId: user._id, role: user.role };
}

export async function requireAdmin(ctx: AuthCtx): Promise<Doc<"users">> {
  const user = await requireUser(ctx);
  if (user.role !== "admin") {
    throw new AuthError("Admin access required.");
  }
  return user;
}

export function resolveRole(
  identity: UserIdentity,
  existingRole: UserRole | undefined,
): UserRole {
  const claim = readRoleClaim(identity);
  if (claim) {
    return claim;
  }
  return existingRole ?? "user";
}

export async function syncUserRecord(
  ctx: MutationCtx,
  identity: UserIdentity,
): Promise<Id<"users">> {
  const existing = await getUserByIdentity(ctx, identity);
  const now = Date.now();
  const displayName = displayNameFromIdentity(identity);
  const handle = handleFromIdentity(identity);
  const role = resolveRole(identity, existing?.role);

  if (existing) {
    await ctx.db.patch(existing._id, {
      tokenIdentifier: identity.tokenIdentifier,
      clerkId: identity.subject,
      displayName,
      handle,
      role,
      updatedAt: now,
    });
    return existing._id;
  }

  return await ctx.db.insert("users", {
    clerkId: identity.subject,
    tokenIdentifier: identity.tokenIdentifier,
    displayName,
    handle,
    role,
    trustedLender: false,
    createdAt: now,
    updatedAt: now,
  });
}
