import type { DateRange, IsoDate, LoanStatus } from "./types";

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export class LoanPolicyError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "LoanPolicyError";
    this.code = code;
  }
}

export interface LoanSnapshot {
  id: string;
  toolId: string;
  borrowerId: string;
  ownerId: string;
  startDate: IsoDate;
  endDate: IsoDate;
  status: LoanStatus;
}

export class LoanPolicyService {
  isIsoDate(value: string): value is IsoDate {
    if (!ISO_DATE_PATTERN.test(value)) {
      return false;
    }

    const [yearText, monthText, dayText] = value.split("-");
    const year = Number(yearText);
    const month = Number(monthText);
    const day = Number(dayText);
    const utc = new Date(Date.UTC(year, month - 1, day));

    return (
      utc.getUTCFullYear() === year &&
      utc.getUTCMonth() === month - 1 &&
      utc.getUTCDate() === day
    );
  }

  validateDateRange(startDate: string, endDate: string): DateRange {
    if (startDate.trim() === "" || endDate.trim() === "") {
      throw new LoanPolicyError(
        "EMPTY_DATE",
        "Start date and end date are required.",
      );
    }

    if (!this.isIsoDate(startDate) || !this.isIsoDate(endDate)) {
      throw new LoanPolicyError(
        "INVALID_DATE",
        "Dates must use the ISO format YYYY-MM-DD.",
      );
    }

    if (startDate > endDate) {
      throw new LoanPolicyError(
        "INVERTED_RANGE",
        "Start date must be on or before the end date.",
      );
    }

    return { startDate, endDate };
  }

  assertNotSelfBorrow(borrowerId: string, ownerId: string): void {
    if (!borrowerId || !ownerId) {
      throw new LoanPolicyError(
        "MISSING_PARTY",
        "Borrower and owner identities are required.",
      );
    }

    if (borrowerId === ownerId) {
      throw new LoanPolicyError(
        "SELF_BORROW",
        "You cannot borrow your own tool.",
      );
    }
  }

  rangesOverlap(left: DateRange, right: DateRange): boolean {
    return left.startDate <= right.endDate && right.startDate <= left.endDate;
  }

  findOverlappingApprovedLoan(
    candidate: DateRange,
    existingLoans: readonly LoanSnapshot[],
    toolId: string,
    ignoreLoanId?: string,
  ): LoanSnapshot | undefined {
    return existingLoans.find((loan) => {
      if (loan.toolId !== toolId || loan.status !== "approved") {
        return false;
      }
      if (ignoreLoanId && loan.id === ignoreLoanId) {
        return false;
      }
      return this.rangesOverlap(candidate, loan);
    });
  }

  assertNoOverlappingApprovedLoan(
    candidate: DateRange,
    existingLoans: readonly LoanSnapshot[],
    toolId: string,
    ignoreLoanId?: string,
  ): void {
    const overlap = this.findOverlappingApprovedLoan(
      candidate,
      existingLoans,
      toolId,
      ignoreLoanId,
    );
    if (overlap) {
      throw new LoanPolicyError(
        "OVERLAPPING_LOAN",
        "This tool already has an approved loan that overlaps the requested dates.",
      );
    }
  }

  canTransition(from: LoanStatus, to: LoanStatus): boolean {
    if (from === "pending" && (to === "approved" || to === "rejected")) {
      return true;
    }
    if (from === "approved" && to === "returned") {
      return true;
    }
    return false;
  }

  assertTransition(from: LoanStatus, to: LoanStatus): void {
    if (!this.canTransition(from, to)) {
      throw new LoanPolicyError(
        "INVALID_TRANSITION",
        `Cannot change a ${from} loan to ${to}.`,
      );
    }
  }

  isOverdue(loan: Pick<LoanSnapshot, "status" | "endDate">, today: IsoDate): boolean {
    if (!this.isIsoDate(today)) {
      throw new LoanPolicyError(
        "INVALID_DATE",
        "Today must use the ISO format YYYY-MM-DD.",
      );
    }
    return loan.status === "approved" && loan.endDate < today;
  }

  daysOverdue(endDate: IsoDate, today: IsoDate): number {
    if (!this.isIsoDate(endDate) || !this.isIsoDate(today)) {
      throw new LoanPolicyError(
        "INVALID_DATE",
        "Dates must use the ISO format YYYY-MM-DD.",
      );
    }
    if (endDate >= today) {
      return 0;
    }

    const endMs = Date.parse(`${endDate}T00:00:00.000Z`);
    const todayMs = Date.parse(`${today}T00:00:00.000Z`);
    return Math.round((todayMs - endMs) / 86_400_000);
  }

  isAvailableOn(
    toolId: string,
    date: IsoDate,
    existingLoans: readonly LoanSnapshot[],
  ): boolean {
    if (!this.isIsoDate(date)) {
      throw new LoanPolicyError(
        "INVALID_DATE",
        "Dates must use the ISO format YYYY-MM-DD.",
      );
    }

    return !existingLoans.some(
      (loan) =>
        loan.toolId === toolId &&
        loan.status === "approved" &&
        loan.startDate <= date &&
        date <= loan.endDate,
    );
  }
}
