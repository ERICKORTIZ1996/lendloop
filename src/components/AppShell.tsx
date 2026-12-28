"use client";

import { UserButton } from "@clerk/nextjs";
import { useConvexAuth, useQuery } from "convex/react";
import Link from "next/link";
import { api } from "../../convex/_generated/api";
import { isAppConfigured } from "@/lib/config";
import { AppNav } from "./AppNav";
import { SiteHeader } from "./SiteHeader";
import { UserSync } from "./UserSync";

export function AppShell({ children }: { children: React.ReactNode }) {
  if (!isAppConfigured()) {
    return (
      <div className="flex min-h-full flex-1 flex-col">
        <SiteHeader />
        <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start justify-center gap-4 px-4 py-12">
          <h1 className="text-2xl font-semibold text-stone-900">
            Setup required
          </h1>
          <p className="text-stone-600">
            Connect Clerk and Convex to use the authenticated LendLoop app.
          </p>
          <Link
            href="/"
            className="rounded-full bg-[#1f4d3a] px-4 py-2 text-sm font-medium text-white"
          >
            Back to LendLoop
          </Link>
        </main>
      </div>
    );
  }

  return <ConfiguredAppShell>{children}</ConfiguredAppShell>;
}

function ConfiguredAppShell({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const currentUser = useQuery(
    api.users.current,
    isAuthenticated ? {} : "skip",
  );

  if (isLoading) {
    return (
      <div className="flex min-h-full flex-1 items-center justify-center text-sm text-stone-500">
        Checking your session…
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex min-h-full flex-1 flex-col">
        <SiteHeader />
        <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start justify-center gap-4 px-4">
          <h1 className="text-2xl font-semibold text-stone-900">
            Sign in to continue
          </h1>
          <p className="text-stone-600">
            Browse the public catalog, or sign in to lend and borrow tools.
          </p>
          <Link
            href="/"
            className="rounded-full bg-[#1f4d3a] px-4 py-2 text-sm font-medium text-white"
          >
            Back to LendLoop
          </Link>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <UserSync />
      <SiteHeader
        signedIn
        actions={
          <div className="flex items-center gap-3">
            {currentUser?.trustedLender ? (
              <span className="hidden rounded-full bg-[#e8f0eb] px-2.5 py-1 text-xs font-medium text-[#1f4d3a] sm:inline">
                Trusted Lender
              </span>
            ) : null}
            <UserButton />
          </div>
        }
      />
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
        <AppNav isAdmin={currentUser?.role === "admin"} />
        {children}
      </div>
    </div>
  );
}
