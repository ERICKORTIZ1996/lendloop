"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/browse", label: "Browse Tools" },
  { href: "/listings", label: "My Listings" },
  { href: "/requests", label: "My Requests" },
  { href: "/incoming", label: "Incoming Requests" },
];

export function AppNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const items = isAdmin
    ? [...links, { href: "/admin", label: "Admin" }]
    : links;

  return (
    <nav className="flex gap-2 overflow-x-auto pb-1">
      {items.map((item) => {
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-medium transition ${
              active
                ? "bg-[#1f4d3a] text-white"
                : "bg-white text-stone-600 ring-1 ring-stone-200 hover:text-stone-900"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
