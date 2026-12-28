"use client";

import { useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { LoanCard } from "@/components/LoanCard";

export default function RequestsPage() {
  const currentUser = useQuery(api.users.current);
  const loans = useQuery(api.loans.listMyRequests, currentUser ? {} : "skip");

  return (
    <section className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-stone-900">My Requests</h1>
        <p className="mt-1 text-sm text-stone-500">
          Track the tools you asked to borrow and the latest automation activity.
        </p>
      </div>
      {loans === undefined ? (
        <p className="text-sm text-stone-500">Loading your requests…</p>
      ) : loans.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-stone-300 bg-white px-6 py-10 text-center text-stone-500">
          You have not requested any tools yet.
        </p>
      ) : (
        <div className="grid gap-4">
          {loans.map((loan) => (
            <LoanCard key={loan._id} loan={loan} perspective="borrower" />
          ))}
        </div>
      )}
    </section>
  );
}
