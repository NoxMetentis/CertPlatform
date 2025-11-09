"use client";

import { Card } from "@/components/ui/card";
import Link from "next/link";

export type NavItem = {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
};

type SidebarProps = {
  items: NavItem[];
  pathname: string;
  roleLabel?: string;
  onNavigate?: () => void;
};

export default function Sidebar({
  items,
  pathname,
  roleLabel,
  onNavigate,
}: SidebarProps) {
  const isActive = (href: string) =>
    pathname === href || (href !== "/dashboard" && pathname?.startsWith(href));

  return (
    <Card className="p-4 bg-white/90 dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-800/70 shadow-sm backdrop-blur">
      <div className="mb-3">
        <div className="text-xs uppercase text-muted-foreground tracking-wide">
          Navigation
        </div>
      </div>

      <nav className="space-y-1">
        {items.map(({ label, href, icon: Icon }) => {
          const active = isActive(href);
          return (
            <Link
              key={href}
              href={href}
              className={[
                "flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition",
                active
                  ? "bg-primary/10 text-primary"
                  : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200",
              ].join(" ")}
              onClick={onNavigate}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>

      {roleLabel && (
        <div className="mt-6 border-t border-slate-200/70 dark:border-slate-800/70 pt-3">
          <div className="text-xs text-muted-foreground">
            Role: <span className="font-medium uppercase">{roleLabel}</span>
          </div>
        </div>
      )}
    </Card>
  );
}
