"use client";

import { SignInButton } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { formatCategory } from "@/lib/format";
import { SiteHeader } from "./SiteHeader";

export function PublicLanding({ configured }: { configured: boolean }) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <SiteHeader
        actions={
          configured ? (
            <SignInButton mode="modal">
              <button className="rounded-full bg-[#1f4d3a] px-4 py-2 text-sm font-medium text-white hover:bg-[#183c2d]">
                Sign in to lend or borrow
              </button>
            </SignInButton>
          ) : (
            <button
              type="button"
              disabled
              className="rounded-full border border-stone-300 px-4 py-2 text-sm text-stone-600 disabled:cursor-not-allowed"
            >
              Sign in to lend or borrow
            </button>
          )
        }
      />
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-10 px-4 py-12">
        <section className="max-w-2xl">
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-[#1f4d3a]">
            LendLoop
          </p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight text-stone-900 sm:text-5xl">
            Borrow what you need. Lend what you don&apos;t.
          </h1>
          <p className="mt-4 max-w-xl text-lg leading-8 text-stone-600">
            A quiet catalog of neighborhood tools. Public listings show only the
            tool name and category until you sign in.
          </p>
        </section>
        {configured ? <PublicToolGrid /> : <EmptyCatalog configured={false} />}
      </main>
    </div>
  );
}

function PublicToolGrid() {
  const tools = useQuery(api.tools.listPublicAvailable);

  if (tools === undefined) {
    return <p className="text-sm text-stone-500">Loading available tools…</p>;
  }

  if (tools.length === 0) {
    return <EmptyCatalog configured />;
  }

  return (
    <section>
      <div className="mb-4 flex items-end justify-between">
        <h2 className="text-lg font-medium text-stone-900">Available now</h2>
        <p className="text-sm text-stone-500">{tools.length} tools</p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tools.map((tool) => (
          <li
            key={tool._id}
            className="rounded-2xl border border-stone-200 bg-[#fffcf8] p-5 shadow-[0_1px_0_rgba(28,25,23,0.04)]"
          >
            <p className="text-base font-medium text-stone-900">{tool.name}</p>
            <p className="mt-2 text-sm text-stone-500">
              {formatCategory(tool.category)}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function EmptyCatalog({ configured }: { configured: boolean }) {
  return (
    <div className="rounded-2xl border border-dashed border-stone-300 bg-[#fffcf8] px-6 py-12 text-center">
      <p className="text-base font-medium text-stone-800">
        {configured
          ? "No tools are listed as available right now."
          : "Available tools will appear here after Convex is connected."}
      </p>
      <p className="mt-2 text-sm text-stone-500">
        Public listings never include owner names, emails, or descriptions.
      </p>
    </div>
  );
}
