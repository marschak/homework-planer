"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", match: "/day", label: "День", icon: "✅" },
  { href: "/table", match: "/table", label: "Таблица", icon: "📅" },
  { href: "/chores", match: "/chores", label: "Задачи", icon: "🧹" },
  { href: "/members", match: "/members", label: "Семья", icon: "👨‍👩‍👧" },
];

export function Nav() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <ul className="mx-auto flex max-w-2xl">
        {LINKS.map((l) => {
          const active = path.startsWith(l.match);
          return (
            <li key={l.href} className="flex-1">
              <Link
                href={l.href}
                className={`flex flex-col items-center py-2 text-xs ${active ? "font-semibold text-accent" : "text-muted"}`}
              >
                <span className="text-lg leading-6">{l.icon}</span>
                {l.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
