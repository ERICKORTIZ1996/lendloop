"use client";

import { useMutation, useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { LoanCard } from "@/components/LoanCard";

export default function AdminPage() {
  const currentUser = useQuery(api.users.current);
  const loans = useQuery(
    api.loans.listAllLoans,
    currentUser?.role === "admin" ? {} : "skip",
  );
  const lenders = useQuery(
    api.users.listLenders,
    currentUser?.role === "admin" ? {} : "skip",
  );
  const tools = useQuery(
    api.tools.listAllForAdmin,
    currentUser?.role === "admin" ? {} : "skip",
  );
  const setTrustedLender = useMutation(api.users.setTrustedLender);
  const removeTool = useMutation(api.tools.remove);
  const markReturned = useMutation(api.loans.markReturned);

  if (currentUser === undefined) {
    return <p className="text-sm text-stone-500">Loading admin tools…</p>;
  }

  if (currentUser?.role !== "admin") {
    return (
      <p className="rounded-2xl border border-stone-200 bg-white px-6 py-10 text-stone-600">
        Admin access is required to view this page.
      </p>
    );
  }

  return (
    <section className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-stone-900">Admin</h1>
        <p className="mt-1 text-sm text-stone-500">
          Review every loan, remove listings, and mark trusted lenders.
        </p>
      </div>

      <div className="space-y-3">
        <h2 className="text-lg font-medium text-stone-900">All loans</h2>
        {loans === undefined ? (
          <p className="text-sm text-stone-500">Loading loans…</p>
        ) : (
          loans.map((loan) => (
            <LoanCard
              key={loan._id}
              loan={loan}
              perspective="admin"
              actions={
                loan.status === "approved" ? (
                  <button
                    className="rounded-full border border-stone-300 px-3 py-1.5 text-sm"
                    onClick={() => void markReturned({ loanId: loan._id })}
                  >
                    Mark returned
                  </button>
                ) : null
              }
            />
          ))
        )}
      </div>

      <div className="space-y-3">
        <h2 className="text-lg font-medium text-stone-900">Lenders</h2>
        <ul className="divide-y divide-stone-200 overflow-hidden rounded-2xl border border-stone-200 bg-[#fffcf8]">
          {(lenders ?? []).map((lender) => (
            <li
              key={lender._id}
              className="flex items-center justify-between gap-3 px-4 py-3"
            >
              <div>
                <p className="font-medium text-stone-900">{lender.displayName}</p>
                <p className="text-sm text-stone-500">@{lender.handle}</p>
              </div>
              <button
                className="rounded-full border border-stone-300 px-3 py-1.5 text-sm"
                onClick={() =>
                  void setTrustedLender({
                    userId: lender._id,
                    trustedLender: !lender.trustedLender,
                  })
                }
              >
                {lender.trustedLender ? "Remove trusted" : "Mark trusted"}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="space-y-3">
        <h2 className="text-lg font-medium text-stone-900">All listings</h2>
        <ul className="space-y-2">
          {(tools ?? []).map((tool) => (
            <li
              key={tool._id}
              className="flex items-center justify-between rounded-2xl border border-stone-200 bg-[#fffcf8] px-4 py-3"
            >
              <div>
                <p className="font-medium text-stone-900">{tool.name}</p>
                <p className="text-sm text-stone-500">{tool.ownerDisplayName}</p>
              </div>
              <button
                className="rounded-full border border-rose-200 px-3 py-1.5 text-sm text-rose-700"
                onClick={() => void removeTool({ toolId: tool._id })}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
