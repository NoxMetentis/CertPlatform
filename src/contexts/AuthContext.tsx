// src/contexts/AuthContext.tsx
"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

/* ---------------------------- Types ---------------------------- */
export type Role = string;

export type AuthUser = {
  id: number;
  email: string;
  role: Role;
  name: string;

  full_name?: string | null;
  username?: string | null;
  company?: string | null;
  country?: string | null;
  department?: string | null;
  designation?: string | null;
  telephone?: string | null;
  address?: string | null;
  zip?: string | null;
  scale?: string | null;
  prodexp?: string | null;
  profile?: string | null;
  user_type?: number | null;
  status?: number | null;
  type?: number | null;
  type_2?: string | null;

  date?: string | null;
};

type AuthContextType = {
  user: AuthUser | null;
  isLoading: boolean;
  login: (
    emailOrUsername: string,
    password: string,
    remember?: boolean
  ) => Promise<boolean>;
  logout: () => void;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/* ------------------------ Helpers ------------------------------ */
function buildAuthUser(raw: any): AuthUser {
  const displayName: string =
    raw?.full_name ?? raw?.username ?? raw?.name ?? raw?.email ?? "User";

  return {
    id: Number(raw?.id),
    email: String(raw?.email ?? ""),
    role: String(raw?.role ?? "user"),
    name: String(displayName),

    full_name: raw?.full_name ?? null,
    username: raw?.username ?? null,
    company: raw?.company ?? null,
    country: raw?.country ?? null,
    department: raw?.department ?? null,
    designation: raw?.designation ?? null,
    telephone: raw?.telephone ?? null,
    address: raw?.address ?? null,
    zip: raw?.zip ?? null,
    scale: raw?.scale ?? null,
    prodexp: raw?.prodexp ?? null,
    profile: raw?.profile ?? null,
    user_type: raw?.user_type ?? null,
    status: raw?.status ?? null,
    type: raw?.type ?? null,
    type_2: raw?.type_2 ?? null,
    date: raw?.date ?? null,
  };
}

function useAutoLogout(logout: () => void) {
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    const schedule = () => {
      const exp = Number(localStorage.getItem("auth_expires_at") || 0);
      if (timerRef.current) window.clearTimeout(timerRef.current);
      if (!exp) return;
      const ms = exp - Date.now();
      if (ms <= 0) {
        logout();
      } else {
        timerRef.current = window.setTimeout(() => logout(), ms);
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") schedule();
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === "auth_expires_at" || e.key === "auth_user_obj") schedule();
    };

    schedule();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("storage", onStorage);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("storage", onStorage);
    };
  }, [logout]);
}

/* --------------------------- Provider -------------------------- */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Hydrate from localStorage on first load
  useEffect(() => {
    try {
      const raw = localStorage.getItem("auth_user_obj");
      if (raw) {
        const parsed = JSON.parse(raw);
        const hydrated = buildAuthUser(parsed);
        setUser(hydrated);
        localStorage.setItem("auth_user_obj", JSON.stringify(hydrated));
      }
    } catch {
      // ignore
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = () => {
    // Clear server cookie marker (middleware uses this)
    document.cookie = "auth_user=; Path=/; Max-Age=0; SameSite=Lax";

    // Clear client state
    localStorage.removeItem("auth_user_obj");
    localStorage.removeItem("auth_expires_at");
    setUser(null);

    // Always hard-jump to home
    if (typeof window !== "undefined") {
      window.location.replace("/");
    }
  };

  useAutoLogout(logout);

  const login = async (
    emailOrUsername: string,
    password: string,
    remember = false
  ) => {
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: emailOrUsername, password }),
      });
      if (!res.ok) return false;

      const data = await res.json();
      if (!data?.ok || !data?.user) return false;

      const safeUser = buildAuthUser(data.user);
      setUser(safeUser);
      localStorage.setItem("auth_user_obj", JSON.stringify(safeUser));

      const ttlSeconds = remember ? 60 * 60 * 24 * 30 : 60 * 60 * 4; // 30d or 4h
      const expiresAt = Date.now() + ttlSeconds * 1000;

      // marker cookie for middleware
      document.cookie = `auth_user=1; Path=/; Max-Age=${ttlSeconds}; SameSite=Lax`;
      localStorage.setItem("auth_expires_at", String(expiresAt));

      // Always hard-jump to /dashboard after successful login
      if (typeof window !== "undefined") {
        window.location.replace("/dashboard");
      }

      return true;
    } catch {
      return false;
    }
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

/* ---------------------------- Consumer ------------------------- */
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}
