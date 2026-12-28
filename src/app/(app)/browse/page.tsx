"use client";

import { useMutation, useQuery } from "convex/react";
import { useMemo, useState } from "react";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { TOOL_CATEGORIES, type ToolCategory } from "@/domain/types";
import { formatCategory } from "@/lib/format";

export default function BrowsePage() {
  const [category, setCategory] = useState<ToolCategory | "all">("all");
  const currentUser = useQuery(api.users.current);
  const tools = useQuery(
    api.tools.listAll,
    currentUser ? (category === "all" ? {} : { category }) : "skip",
  );
  const requestLoan = useMutation(api.loans.requestLoan);
  const [pendingToolId, setPendingToolId] = useState<string | null>(null);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [error, setError] = useState<string | null>(null);

  const visibleTools = useMemo(() => tools ?? [], [tools]);

  async function submitRequest(toolId: Id<"tools">) {
    setError(null);
    try {
      await requestLoan({
        toolId,
        startDate,
        endDate,
      });
      setPendingToolId(null);
      setStartDate("");
      setEndDate("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to request this tool.");
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-stone-900">Browse Tools</h1>
          <p className="mt-1 text-sm text-stone-500">
            Filter by category and request a loan with an ISO date range.
          </p>
        </div>
        <label className="text-sm text-stone-600">
          Category
          <select
            className="ml-2 rounded-lg border border-stone-300 bg-white px-3 py-2"
            value={category}
            onChange={(event) =>
              setCategory(event.target.value as ToolCategory | "all")
            }
          >
            <option value="all">All</option>
            {TOOL_CATEGORIES.map((value) => (
              <option key={value} value={value}>
                {formatCategory(value)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {tools === undefined ? (
        <p className="text-sm text-stone-500">Loading tools…</p>
      ) : visibleTools.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-stone-300 bg-white px-6 py-10 text-center text-stone-500">
          No listed tools match this filter.
        </p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {visibleTools.map((tool) => {
            const isOwner = currentUser?._id === tool.ownerId;
            return (
              <li
                key={tool._id}
                className="rounded-2xl border border-stone-200 bg-[#fffcf8] p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-medium text-stone-900">{tool.name}</h2>
                    <p className="mt-1 text-sm text-stone-500">
                      {formatCategory(tool.category)} · {tool.condition}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                      tool.available
                        ? "bg-emerald-50 text-emerald-800"
                        : "bg-stone-100 text-stone-600"
                    }`}
                  >
                    {tool.available ? "Available" : "On loan"}
                  </span>
                </div>
                <p className="mt-3 text-sm leading-6 text-stone-600">
                  {tool.description || "No description provided."}
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-stone-600">
                  <span>{tool.ownerDisplayName}</span>
                  {tool.trustedLender ? (
                    <span className="rounded-full bg-[#e8f0eb] px-2 py-0.5 text-xs font-medium text-[#1f4d3a]">
                      Trusted Lender
                    </span>
                  ) : null}
                </div>
                {!isOwner && tool.available ? (
                  pendingToolId === tool._id ? (
                    <form
                      className="mt-4 grid gap-3 sm:grid-cols-2"
                      onSubmit={(event) => {
                        event.preventDefault();
                        void submitRequest(tool._id);
                      }}
                    >
                      <input
                        type="date"
                        required
                        value={startDate}
                        onChange={(event) => setStartDate(event.target.value)}
                        className="rounded-lg border border-stone-300 px-3 py-2"
                      />
                      <input
                        type="date"
                        required
                        value={endDate}
                        onChange={(event) => setEndDate(event.target.value)}
                        className="rounded-lg border border-stone-300 px-3 py-2"
                      />
                      <button
                        type="submit"
                        className="rounded-full bg-[#1f4d3a] px-4 py-2 text-sm font-medium text-white sm:col-span-2"
                      >
                        Send request
                      </button>
                    </form>
                  ) : (
                    <button
                      className="mt-4 rounded-full border border-stone-300 px-4 py-2 text-sm font-medium text-stone-800"
                      onClick={() => setPendingToolId(tool._id)}
                    >
                      Request loan
                    </button>
                  )
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      {error ? <p className="text-sm text-rose-700">{error}</p> : null}
    </section>
  );
}
