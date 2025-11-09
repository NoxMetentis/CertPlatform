// src/components/auth/ProtectedRoute.tsx
"use client";

import { ReactNode, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2 } from "lucide-react";

type Role = "admin" | "engineer" | "atp" | "user";

const ROLE_GROUPS: Record<"user" | "admin", Role[]> = {
  // "user" means general access: user, engineer, atp, and admin (superuser)
  user: ["user", "engineer", "atp", "admin"],
  // admin-only
  admin: ["admin"],
};

export function ProtectedRoute({
  children,
  requiredRole = "user",
  // optional explicit list if you ever need it
  roles,
}: {
  children: ReactNode;
  requiredRole?: "user" | "admin";
  roles?: Role[];
}) {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname() || "/";

  // Allowed roles for this page
  const allowedRoles = roles ?? ROLE_GROUPS[requiredRole];

  const hasAccess =
    !!user && allowedRoles.includes((user.role || "user") as Role);

  useEffect(() => {
    if (isLoading) return;

    // Not logged in → go to login with callback
    if (!user) {
      router.replace(`/login?callbackUrl=${encodeURIComponent(pathname)}`);
      return;
    }

    // Logged in but not authorized → optional 403 page or back to dashboard
    if (!hasAccess) {
      router.replace("/403"); // create this page if you want, or use "/"
    }
  }, [isLoading, user, hasAccess, router, pathname]);

  // While figuring out auth or redirecting, keep it tidy
  if (isLoading || !user || !hasAccess) {
    return (
      <div className="min-h-[40vh] flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  return <>{children}</>;
}
