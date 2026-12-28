import type { UserRole } from "./types";

export interface Actor {
  userId: string;
  role: UserRole;
}

export interface OwnedResource {
  ownerId: string;
}

export interface LoanParties {
  ownerId: string;
  borrowerId: string;
}

function isKnownRole(role: string): role is UserRole {
  return role === "user" || role === "admin";
}

function isAuthenticated(actor: Actor | null | undefined): actor is Actor {
  return Boolean(
    actor &&
      typeof actor.userId === "string" &&
      actor.userId.length > 0 &&
      isKnownRole(actor.role),
  );
}

export class AuthorizationService {
  canEditTool(actor: Actor | null | undefined, tool: OwnedResource): boolean {
    if (!isAuthenticated(actor) || !tool.ownerId) {
      return false;
    }
    return actor.userId === tool.ownerId;
  }

  canDeleteTool(actor: Actor | null | undefined, tool: OwnedResource): boolean {
    if (!isAuthenticated(actor) || !tool.ownerId) {
      return false;
    }
    return actor.role === "admin" || actor.userId === tool.ownerId;
  }

  canDecideLoanRequest(
    actor: Actor | null | undefined,
    loan: LoanParties,
  ): boolean {
    if (!isAuthenticated(actor) || !loan.ownerId) {
      return false;
    }
    return actor.userId === loan.ownerId;
  }

  canMarkLoanReturned(
    actor: Actor | null | undefined,
    loan: LoanParties,
  ): boolean {
    if (!isAuthenticated(actor) || !loan.ownerId) {
      return false;
    }
    return actor.role === "admin" || actor.userId === loan.ownerId;
  }

  canViewAllLoans(actor: Actor | null | undefined): boolean {
    return isAuthenticated(actor) && actor.role === "admin";
  }

  canToggleTrustedLender(actor: Actor | null | undefined): boolean {
    return isAuthenticated(actor) && actor.role === "admin";
  }
}
