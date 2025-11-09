// app/dashboard/layout.tsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ReactNode, useMemo, useState } from "react";

import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { useAuth } from "@/contexts/AuthContext";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

import {
  Award,
  BadgeCheck,
  Building2,
  CalendarDays, // ✅ added
  FileText,
  FolderCog,
  Layers,
  LayoutDashboard,
  Menu,
  ReceiptText,
  TicketPercent,
  Users,
  X,
} from "lucide-react";

// ---- Roles (including explicit atp-atep) ----
type Role = "admin" | "engineer" | "atp" | "atp-atep" | "user" | undefined;

// ---- Nav types ----
type NavLink = {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean; // when true, highlight only on exact pathname match
};

type NavGroup = {
  title: string;
  items: NavLink[];
};

// ---- Small helper ----
function isActivePath(pathname: string, href: string, exact?: boolean) {
  if (exact) return pathname === href || pathname === `${href}/`;
  // default: active if current path starts with href (for group pages)
  return (
    pathname === href || (href !== "/dashboard" && pathname?.startsWith(href))
  );
}

// ---- Sidebar with grouped sections ----
function Sidebar({
  groups,
  pathname,
  roleLabel,
  onNavigate,
}: {
  groups: NavGroup[];
  pathname: string;
  roleLabel?: string;
  onNavigate?: () => void;
}) {
  return (
    <Card className="p-4 bg-white/90 dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-800/70 shadow-sm backdrop-blur">
      <div className="mb-3">
        <div className="text-xs uppercase text-muted-foreground tracking-wide">
          Navigation
        </div>
      </div>

      <nav className="space-y-4">
        {groups.map((group) => (
          <div key={group.title}>
            <div className="px-2 text-[11px] uppercase tracking-wide text-muted-foreground mb-2">
              {group.title}
            </div>
            <div className="space-y-1">
              {group.items.map(({ label, href, icon: Icon, exact }) => {
                const active = isActivePath(pathname, href, exact);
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
            </div>
          </div>
        ))}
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

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <ProtectedRoute requiredRole="user">
      <Shell>{children}</Shell>
    </ProtectedRoute>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Normalize role (map "atp/atep" or "atp_atep" → "atp-atep")
  const role: Role = (() => {
    const r = user?.role?.toLowerCase?.() ?? "user";
    if (r === "atp/atep" || r === "atp_atep") return "atp-atep";
    if (["admin", "engineer", "atp", "atp-atep", "user"].includes(r)) {
      return r as Role;
    }
    return "user";
  })();

  // Build grouped nav based on role
  const groups = useMemo<NavGroup[]>(() => {
    const COMMON: NavGroup = {
      title: "General",
      items: [
        {
          label: "Dashboard",
          href: "/dashboard",
          icon: LayoutDashboard,
          exact: true,
        },
        { label: "History", href: "/dashboard/history", icon: ReceiptText },
      ],
    };

    // ----- Certificates section (role-aware) -----
    const certificatesItems: NavLink[] = [];

    // Show Browse Certificates to non-admin roles only
    if (role == "user" || role == "engineer") {
      certificatesItems.push({
        label: "Browse Certificates",
        href: "/dashboard/certificates",
        icon: Award,
        exact: true, // highlight ONLY on the browse page itself
      });
    }

    // Certificate Issuance: Admin & ATP/ATeP
    if (role === "admin" || role === "atp" || role === "atp-atep") {
      certificatesItems.push({
        label:
          role === "admin"
            ? "Applied Certificates (Admin)"
            : "Applied Certificates (ATP/ATeP)",
        href: "/dashboard/applied-certificates",
        icon: BadgeCheck,
      });
    }

    // Certificates Name List: Admin only
    if (role === "admin") {
      certificatesItems.push({
        label: "Certificates Name List",
        href: "/dashboard/certificates/names",
        icon: Layers, // highlight for /names and any children
      });
    }

    const CERTIFICATES: NavGroup = {
      title: "Certificates",
      items: certificatesItems,
    };

    // ----- Documents section -----
    const documentsItems: NavLink[] = [];

    // End-user documents
    if (
      role === "engineer" ||
      role === "atp" ||
      role === "atp-atep" ||
      role === "user"
    ) {
      documentsItems.push({
        label: "My Documents",
        href: "/dashboard/documents",
        icon: FileText,
      });
    }

    // Manage Uploaded Documents: Admin + ATP/ATeP
    if (role === "admin") {
      documentsItems.push({
        label: "Manage Uploaded Documents",
        href: "/dashboard/documents/manage",
        icon: FolderCog,
      });
    }

    const DOCUMENTS: NavGroup | null =
      documentsItems.length > 0
        ? { title: "Documents", items: documentsItems }
        : null;

    // ----- Admin section -----
    const adminItems: NavLink[] = [];

    if (role === "atp" || role === "atp-atep") {
      adminItems.push({
        label: "Manage Certificates for ATP/ATeP",
        href: "/dashboard/atp-rights",
        icon: BadgeCheck,
      });
    }
    if (role === "admin") {
      adminItems.push(
        { label: "Users", href: "/dashboard/users", icon: Users },
        { label: "ATP/ATeP", href: "/dashboard/atp-atep", icon: Building2 },
        { label: "Vouchers", href: "/dashboard/vouchers", icon: TicketPercent },
        {
          label: "Manage Certificates for ATP/ATeP",
          href: "/dashboard/atp-rights",
          icon: BadgeCheck,
        },

        {
          label: "Event Management",
          href: "/dashboard/event-management",
          icon: CalendarDays,
        }
      );
    }
    const ADMIN: NavGroup | null =
      adminItems.length > 0
        ? { title: "Administration", items: adminItems }
        : null;

    return [
      COMMON,
      CERTIFICATES,
      ...(DOCUMENTS ? [DOCUMENTS] : []),
      ...(ADMIN ? [ADMIN] : []),
    ];
  }, [role]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Mobile top bar with sidebar toggle */}
      <div className="lg:hidden sticky top-16 z-40 border-b border-slate-200/70 dark:border-slate-800/70 bg-white/90 dark:bg-slate-900/70 backdrop-blur">
        <div className="container mx-auto px-4 py-2 flex items-center justify-between">
          <div className="text-sm font-medium text-muted-foreground">
            {user?.name ? `Welcome, ${user.name}` : "Dashboard"}
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </Button>
        </div>
      </div>

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-6 grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6">
        {/* Sidebar */}
        <aside
          className={[
            "lg:sticky lg:top-20 h-max",
            open ? "" : "hidden lg:block",
          ].join(" ")}
        >
          <Sidebar
            groups={groups}
            pathname={pathname || "/dashboard"}
            roleLabel={role}
            onNavigate={() => setOpen(false)}
          />
        </aside>

        {/* Main content */}
        <main>{children}</main>
      </div>
    </div>
  );
}
