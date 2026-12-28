import { describe, expect, it } from "vitest";
import { AuthorizationService, type Actor } from "./authorization";

const authz = new AuthorizationService();

const owner: Actor = { userId: "owner_1", role: "user" };
const borrower: Actor = { userId: "borrower_1", role: "user" };
const stranger: Actor = { userId: "stranger_1", role: "user" };
const admin: Actor = { userId: "admin_1", role: "admin" };
const tool = { ownerId: "owner_1" };
const loan = { ownerId: "owner_1", borrowerId: "borrower_1" };

describe("AuthorizationService fail-closed RBAC", () => {
  it("denies every permission when the actor is missing or malformed", () => {
    expect(authz.canEditTool(null, tool)).toBe(false);
    expect(authz.canDeleteTool(undefined, tool)).toBe(false);
    expect(
      authz.canDecideLoanRequest({ userId: "", role: "admin" }, loan),
    ).toBe(false);
    expect(
      authz.canMarkLoanReturned(
        { userId: "admin_1", role: "superadmin" as Actor["role"] },
        loan,
      ),
    ).toBe(false);
    expect(authz.canViewAllLoans(null)).toBe(false);
    expect(authz.canToggleTrustedLender(undefined)).toBe(false);
  });

  it("lets owners edit and delete their own tools", () => {
    expect(authz.canEditTool(owner, tool)).toBe(true);
    expect(authz.canDeleteTool(owner, tool)).toBe(true);
  });

  it("prevents non-owners from editing tools, including admins", () => {
    expect(authz.canEditTool(stranger, tool)).toBe(false);
    expect(authz.canEditTool(admin, tool)).toBe(false);
  });

  it("lets admins delete any tool and blocks strangers", () => {
    expect(authz.canDeleteTool(admin, tool)).toBe(true);
    expect(authz.canDeleteTool(stranger, tool)).toBe(false);
    expect(authz.canDeleteTool(borrower, tool)).toBe(false);
  });

  it("lets only the tool owner decide a loan request", () => {
    expect(authz.canDecideLoanRequest(owner, loan)).toBe(true);
    expect(authz.canDecideLoanRequest(admin, loan)).toBe(false);
    expect(authz.canDecideLoanRequest(borrower, loan)).toBe(false);
  });

  it("lets the owner or an admin mark a loan returned", () => {
    expect(authz.canMarkLoanReturned(owner, loan)).toBe(true);
    expect(authz.canMarkLoanReturned(admin, loan)).toBe(true);
    expect(authz.canMarkLoanReturned(borrower, loan)).toBe(false);
  });

  it("restricts all-loans visibility and trusted-lender toggles to admins", () => {
    expect(authz.canViewAllLoans(admin)).toBe(true);
    expect(authz.canToggleTrustedLender(admin)).toBe(true);
    expect(authz.canViewAllLoans(owner)).toBe(false);
    expect(authz.canToggleTrustedLender(owner)).toBe(false);
  });
});
