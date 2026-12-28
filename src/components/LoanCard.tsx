"use client";

import { StatusPill } from "./StatusPill";
import { AutomationTimeline, type AutomationEventView } from "./AutomationTimeline";
import type { LoanStatus, ToolCategory } from "@/domain/types";
import { formatCategory } from "@/lib/format";

export interface LoanCardData {
  _id: string;
  toolName: string;
  category: ToolCategory | string;
  borrowerName: string;
  ownerName: string;
  startDate: string;
  endDate: string;
  status: LoanStatus;
  overdue: boolean;
  automationEvents: AutomationEventView[];
}

export function LoanCard({
  loan,
  perspective,
  actions,
}: {
  loan: LoanCardData;
  perspective: "borrower" | "owner" | "admin";
  actions?: React.ReactNode;
}) {
  return (
    <article className="rounded-2xl border border-stone-200 bg-[#fffcf8] p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-medium text-stone-900">{loan.toolName}</h2>
          <p className="mt-1 text-sm text-stone-500">
            {formatCategory(loan.category)} · {loan.startDate} to {loan.endDate}
          </p>
        </div>
        <StatusPill status={loan.status} overdue={loan.overdue} />
      </div>
      <p className="mt-3 text-sm text-stone-600">
        {perspective === "borrower"
          ? `Lender: ${loan.ownerName}`
          : `Borrower: ${loan.borrowerName}`}
      </p>
      <div className="mt-4 border-t border-stone-200 pt-4">
        <p className="mb-2 text-xs font-medium uppercase tracking-[0.16em] text-stone-500">
          Automation activity
        </p>
        <AutomationTimeline events={loan.automationEvents} />
      </div>
      {actions ? <div className="mt-4 flex flex-wrap gap-2">{actions}</div> : null}
    </article>
  );
}
