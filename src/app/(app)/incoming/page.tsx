"use client";

import { useMutation, useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { LoanCard } from "@/components/LoanCard";

export default function IncomingPage() {
  const currentUser = useQuery(api.users.current);
  const loans = useQuery(
    api.loans.listIncomingRequests,
    currentUser ? {} : "skip",
  );
  const approveLoan = useMutation(api.loans.approveLoan);
  const rejectLoan = useMutation(api.loans.rejectLoan);
  const markReturned = useMutation(api.loans.markReturned);

  return (
    <section className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-stone-900">Incoming Requests</h1>
        <p className="mt-1 text-sm text-stone-500">
          Approve, reject, or mark returned. Only you can decide requests for your tools.
        </p>
      </div>
      {loans === undefined ? (
        <p className="text-sm text-stone-500">Loading incoming requests…</p>
      ) : loans.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-stone-300 bg-white px-6 py-10 text-center text-stone-500">
          No one has requested your tools yet.
        </p>
      ) : (
        <div className="grid gap-4">
          {loans.map((loan) => (
            <LoanCard
              key={loan._id}
              loan={loan}
              perspective="owner"
              actions={
                <>
                  {loan.status === "pending" ? (
                    <>
                      <button
                        className="rounded-full bg-[#1f4d3a] px-3 py-1.5 text-sm font-medium text-white"
                        onClick={() => void approveLoan({ loanId: loan._id })}
                      >
                        Approve
                      </button>
                      <button
                        className="rounded-full border border-stone-300 px-3 py-1.5 text-sm"
                        onClick={() => void rejectLoan({ loanId: loan._id })}
                      >
                        Reject
                      </button>
                    </>
                  ) : null}
                  {loan.status === "approved" ? (
                    <button
                      className="rounded-full border border-stone-300 px-3 py-1.5 text-sm"
                      onClick={() => void markReturned({ loanId: loan._id })}
                    >
                      Mark returned
                    </button>
                  ) : null}
                </>
              }
            />
          ))}
        </div>
      )}
    </section>
  );
}
