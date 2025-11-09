"use client";

import { useAuth } from "@/contexts/AuthContext";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function LogoutPage() {
  const { logout } = useAuth();
  const router = useRouter();

  // app/logout/page.tsx
  useEffect(() => {
    logout();
    const t = setTimeout(() => router.replace("/"), 200);
    return () => clearTimeout(t);
  }, [logout, router]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-primary" />
        <p className="text-muted-foreground">Signing you out…</p>
      </div>
    </div>
  );
}
