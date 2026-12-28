export function SetupBanner() {
  return (
    <div
      role="status"
      className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <p className="font-medium">Local setup is incomplete.</p>
        <p className="text-amber-900/80">
          Add Clerk and Convex keys from <code>.env.example</code> to enable
          sign-in and live listings. The public shell still renders for CI builds.
        </p>
      </div>
    </div>
  );
}
