"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bookmark, Cpu, Network, Settings, Upload } from "lucide-react";

const MOBILE_NAV_ITEMS = [
  { href: "/", label: "Yer İmleri", icon: Bookmark },
  { href: "/mindmap", label: "Harita", icon: Network },
  { href: "/pipeline", label: "Analiz", icon: Cpu },
  { href: "/import", label: "Aktar", icon: Upload },
  { href: "/settings", label: "Ayarlar", icon: Settings },
];

export default function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Mobil gezinme"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 h-14 bg-white/95 dark:bg-zinc-950/95 backdrop-blur border-t border-slate-200/80 dark:border-zinc-800 grid grid-cols-5"
    >
      {MOBILE_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex flex-col items-center justify-center gap-1 transition-colors ${
              isActive
                ? "text-slate-900 dark:text-zinc-100"
                : "text-slate-400 dark:text-zinc-500 hover:text-slate-700 dark:hover:text-zinc-300"
            }`}
          >
            <Icon className="h-4 w-4" strokeWidth={1.5} />
            <span className="text-[10px] font-medium leading-none">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
