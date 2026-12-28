import { describe, expect, it } from "vitest";
import { LoanPolicyError, LoanPolicyService, type LoanSnapshot } from "./loanPolicy";

const policy = new LoanPolicyService();

const approvedLoan: LoanSnapshot = {
  id: "loan_1",
  toolId: "tool_1",
  borrowerId: "user_b",
  ownerId: "user_a",
  startDate: "2026-04-10",
  endDate: "2026-04-12",
  status: "approved",
};

describe("LoanPolicyService date validation", () => {
  it("accepts a valid inclusive ISO date range", () => {
    expect(policy.validateDateRange("2026-04-10", "2026-04-12")).toEqual({
      startDate: "2026-04-10",
      endDate: "2026-04-12",
    });
  });

  it("accepts a single-day loan", () => {
    expect(policy.validateDateRange("2026-04-10", "2026-04-10")).toEqual({
      startDate: "2026-04-10",
      endDate: "2026-04-10",
    });
  });

  it("rejects empty dates", () => {
    expect(() => policy.validateDateRange("", "2026-04-12")).toThrow(
      LoanPolicyError,
    );
    expect(() => policy.validateDateRange("2026-04-10", "   ")).toThrow(
      /required/i,
    );
  });

  it("rejects non ISO dates and impossible calendar days", () => {
    expect(() => policy.validateDateRange("04/10/2026", "2026-04-12")).toThrow(
      /YYYY-MM-DD/,
    );
    expect(() => policy.validateDateRange("2026-02-30", "2026-03-01")).toThrow(
      /YYYY-MM-DD/,
    );
    expect(policy.isIsoDate("2026-13-01")).toBe(false);
  });

  it("rejects inverted ranges", () => {
    expect(() => policy.validateDateRange("2026-04-12", "2026-04-10")).toThrow(
      /on or before/,
    );
  });
});

describe("LoanPolicyService borrowing rules", () => {
  it("prevents self-borrowing", () => {
    expect(() => policy.assertNotSelfBorrow("user_a", "user_a")).toThrow(
      /own tool/,
    );
  });

  it("allows borrowing from another owner", () => {
    expect(() => policy.assertNotSelfBorrow("user_b", "user_a")).not.toThrow();
  });

  it("detects overlapping approved loans on the same tool", () => {
    expect(
      policy.findOverlappingApprovedLoan(
        { startDate: "2026-04-12", endDate: "2026-04-14" },
        [approvedLoan],
        "tool_1",
      )?.id,
    ).toBe("loan_1");
  });

  it("ignores pending loans and other tools when checking overlap", () => {
    const pending: LoanSnapshot = { ...approvedLoan, status: "pending" };
    expect(
      policy.findOverlappingApprovedLoan(
        { startDate: "2026-04-10", endDate: "2026-04-12" },
        [pending],
        "tool_1",
      ),
    ).toBeUndefined();
    expect(
      policy.findOverlappingApprovedLoan(
        { startDate: "2026-04-10", endDate: "2026-04-12" },
        [approvedLoan],
        "tool_2",
      ),
    ).toBeUndefined();
  });

  it("allows adjacent non-overlapping ranges", () => {
    expect(
      policy.rangesOverlap(
        { startDate: "2026-04-10", endDate: "2026-04-12" },
        { startDate: "2026-04-13", endDate: "2026-04-15" },
      ),
    ).toBe(false);
  });

  it("throws when approving an overlapping range", () => {
    expect(() =>
      policy.assertNoOverlappingApprovedLoan(
        { startDate: "2026-04-11", endDate: "2026-04-11" },
        [approvedLoan],
        "tool_1",
      ),
    ).toThrow(/overlaps/);
  });
});

describe("LoanPolicyService state machine", () => {
  it("allows pending to approved or rejected", () => {
    expect(policy.canTransition("pending", "approved")).toBe(true);
    expect(policy.canTransition("pending", "rejected")).toBe(true);
  });

  it("allows approved to returned", () => {
    expect(policy.canTransition("approved", "returned")).toBe(true);
  });

  it("rejects invalid transitions", () => {
    expect(policy.canTransition("pending", "returned")).toBe(false);
    expect(policy.canTransition("rejected", "approved")).toBe(false);
    expect(policy.canTransition("returned", "approved")).toBe(false);
    expect(() => policy.assertTransition("approved", "rejected")).toThrow(
      /Cannot change/,
    );
  });
});

describe("LoanPolicyService overdue detection", () => {
  it("marks approved loans overdue after the end date", () => {
    expect(policy.isOverdue(approvedLoan, "2026-04-13")).toBe(true);
    expect(policy.daysOverdue("2026-04-12", "2026-04-15")).toBe(3);
  });

  it("does not mark loans overdue on the due date", () => {
    expect(policy.isOverdue(approvedLoan, "2026-04-12")).toBe(false);
    expect(policy.daysOverdue("2026-04-12", "2026-04-12")).toBe(0);
  });

  it("does not mark pending or returned loans overdue", () => {
    expect(
      policy.isOverdue({ status: "pending", endDate: "2026-04-01" }, "2026-04-13"),
    ).toBe(false);
    expect(
      policy.isOverdue(
        { status: "returned", endDate: "2026-04-01" },
        "2026-04-13",
      ),
    ).toBe(false);
  });

  it("reports tool availability for a given day", () => {
    expect(policy.isAvailableOn("tool_1", "2026-04-11", [approvedLoan])).toBe(
      false,
    );
    expect(policy.isAvailableOn("tool_1", "2026-04-13", [approvedLoan])).toBe(
      true,
    );
  });
});
