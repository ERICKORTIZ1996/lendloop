import Link from "next/link";

export function SiteHeader({
  signedIn = false,
  actions,
}: {
  signedIn?: boolean;
  actions?: React.ReactNode;
}) {
  return (
    <header className="border-b border-stone-200/80 bg-[#fffcf8]/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
        <Link href={signedIn ? "/browse" : "/"} className="flex items-baseline gap-2">
          <span className="text-lg font-semibold tracking-tight text-stone-900">
            LendLoop
          </span>
          <span className="hidden text-sm text-stone-600 sm:inline">
            Neighborhood tool library
          </span>
        </Link>
        <div className="flex items-center gap-3">{actions}</div>
      </div>
    </header>
  );
}
