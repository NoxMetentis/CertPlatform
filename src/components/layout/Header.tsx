// components/layout/Header.tsx
"use client";

import logo from "@/assets/IPv6logo.jpg";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import {
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldPlus,
  User as UserIcon,
  Users as UsersIcon,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";

const navigation = [
  { name: "Home", href: "/" },
  { name: "About Us", href: "/about" },
  { name: "Courses", href: "/courses" },
  { name: "Certified Engineers", href: "/certified-engineers" },
  { name: "Certified ATP/ATeP", href: "/certified-atp-atep" },
  { name: "Events", href: "/events" },
  { name: "Contact", href: "/contact" },
];

const fetcher = (url: string) =>
  fetch(url, { cache: "no-store" }).then((r) => r.json());

function initialsFromName(name?: string | null) {
  if (!name) return "U";
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]!.toUpperCase())
    .join("");
}
function resolveProfileSrc(path?: string | null) {
  if (!path) return "";
  if (path.startsWith("http")) return path;
  return path.startsWith("/") ? path : `/${path}`;
}
function bust(url?: string | null) {
  if (!url) return "";
  const u = resolveProfileSrc(url);
  const ver = encodeURIComponent((u.split("/").pop() || "").slice(-16));
  const sep = u.includes("?") ? "&" : "?";
  return `${u}${sep}v=${ver}`;
}
function isActive(pathname: string | null, href: string) {
  if (!pathname) return false;
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(href + "/");
}

function UserAvatar({
  name,
  src,
  size = 32,
  className = "",
}: {
  name?: string | null;
  src?: string | null;
  size?: number;
  className?: string;
}) {
  const [err, setErr] = useState(false);
  const safeSrc = useMemo(() => (err ? "" : bust(src)), [src, err]);
  const initials = initialsFromName(name);
  const dim = `${size}px`;
  return (
    <Avatar
      className={["rounded-full", className].filter(Boolean).join(" ")}
      style={{ width: dim, height: dim }}
    >
      {safeSrc ? (
        <AvatarImage
          key={safeSrc}
          src={safeSrc}
          alt={name || "User"}
          onError={() => setErr(true)}
        />
      ) : null}
      <AvatarFallback
        className="bg-sky-200 text-slate-800 text-xs font-semibold select-none"
        title={name || "User"}
      >
        {initials}
      </AvatarFallback>
    </Avatar>
  );
}

export default function Header(props: React.HTMLAttributes<HTMLElement>) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [registerChoiceOpen, setRegisterChoiceOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();

  const uid = user?.id as number | undefined;
  const { data: prof } = useSWR(
    uid ? `/api/account/profile?userId=${uid}` : null,
    fetcher,
    {
      revalidateOnFocus: true,
      dedupingInterval: 0,
    }
  );

  const displayName = useMemo(
    () =>
      (prof?.ok ? prof.data?.name : null) ||
      (user as any)?.name ||
      (user as any)?.full_name ||
      (user as any)?.username ||
      "User",
    [prof, user]
  );
  const profileSrc = useMemo<string | undefined>(
    () =>
      (prof?.ok ? prof.data?.profile : undefined) ??
      ((user as any)?.profile as string | undefined),
    [prof, user]
  );

  const profileBtnRef = useRef<HTMLButtonElement | null>(null);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setProfileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!profileOpen) return;
    const onKey = (e: KeyboardEvent) =>
      e.key === "Escape" && setProfileOpen(false);
    const onClick = (e: MouseEvent) => {
      const t = e.target as Node;
      if (
        profileMenuRef.current?.contains(t) ||
        profileBtnRef.current?.contains(t)
      )
        return;
      setProfileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onClick);
    };
  }, [profileOpen]);

  useEffect(() => {
    const handler = () => {
      if (uid) window.dispatchEvent(new Event("visibilitychange"));
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, [uid]);

  const onLogout = useCallback(() => {
    setProfileOpen(false);
    logout();

    if (typeof window !== "undefined") {
      window.location.replace("/"); // not /home
    }
  }, [logout]);

  return (
    <header
      {...props}
      className={`sticky top-0 z-50 w-full border-b border-border bg-white ${
        scrolled ? "shadow-sm" : ""
      } ${props.className ?? ""}`}
    >
      <div className="h-1 bg-gradient-to-r from-indigo-600 via-sky-500 to-cyan-400" />

      <nav className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          {/* Logo */}
          <Link
            href="/"
            className="group flex items-center space-x-2 text-xl font-bold text-primary cursor-pointer"
          >
            <div className="relative h-10 w-10 rounded-md ring-1 ring-primary/30 bg-white overflow-hidden">
              <Image
                src={logo}
                alt="IPv6 Forum Education"
                fill
                priority
                className="object-contain"
              />
            </div>
            <span className="hidden sm:block text-slate-800 group-hover:opacity-90">
              IPv6Forum Education
            </span>
          </Link>

          {/* Desktop Nav */}
          <DesktopNav />

          {/* Right side */}
          <div className="flex items-center gap-2">
            {user ? (
              <>
                {/* Profile button (desktop) */}
                <button
                  ref={profileBtnRef}
                  onClick={() => setProfileOpen((v) => !v)}
                  aria-haspopup="menu"
                  aria-expanded={profileOpen}
                  className="hidden lg:flex items-center gap-3 rounded-xl border px-3 py-1.5 cursor-pointer outline-none bg-white hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-primary/40 relative"
                >
                  <div className="relative">
                    <span className="absolute inset-0 -z-10 rounded-full bg-gradient-to-tr from-indigo-500 via-sky-500 to-cyan-400 p-[2px]" />
                    <div className="relative rounded-full bg-white p-[2px]">
                      <UserAvatar
                        name={displayName}
                        src={profileSrc}
                        size={32}
                      />
                    </div>
                  </div>

                  <div className="flex min-w-0 flex-col items-start">
                    <span className="text-xs text-slate-500 leading-none">
                      Signed in as
                    </span>
                    <span className="text-sm font-semibold text-slate-900 truncate max-w-[12rem]">
                      {displayName}
                    </span>
                  </div>

                  <ChevronDown
                    className={`w-4 h-4 text-slate-500 transition-transform ${
                      profileOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {/* Inline dropdown (desktop) */}
                {profileOpen && (
                  <div
                    ref={profileMenuRef}
                    role="menu"
                    className="hidden lg:block absolute right-4 top-[64px] z-50 w-72 rounded-xl border bg-white shadow-lg"
                  >
                    <div className="p-3 border-b bg-gradient-to-r from-indigo-50 via-sky-50 to-cyan-50 rounded-t-xl">
                      <div className="flex items-center gap-3">
                        <div className="relative">
                          <span className="absolute inset-0 -z-10 rounded-full bg-gradient-to-tr from-indigo-500 via-sky-500 to-cyan-400 p-[2px]" />
                          <div className="relative rounded-full bg-white p-[2px]">
                            <UserAvatar
                              name={displayName}
                              src={profileSrc}
                              size={40}
                            />
                          </div>
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate">
                            {displayName}
                          </div>
                          <div className="text-xs text-slate-500">
                            Account menu
                          </div>
                        </div>
                      </div>
                    </div>

                    <nav className="py-1">
                      <Link
                        href="/dashboard"
                        className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-slate-50"
                        onClick={() => setProfileOpen(false)}
                      >
                        <LayoutDashboard className="w-4 h-4" />
                        Dashboard
                      </Link>
                      <Link
                        href="/account"
                        className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-slate-50"
                        onClick={() => setProfileOpen(false)}
                      >
                        <UserIcon className="w-4 h-4" />
                        Account
                      </Link>
                      <div className="my-1 h-px bg-muted" />
                      <button
                        onClick={onLogout}
                        className="w-full text-left flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                      >
                        <LogOut className="w-4 h-4" />
                        Logout
                      </button>
                    </nav>
                  </div>
                )}

                {/* Mobile hamburger */}
                <Button
                  variant="ghost"
                  size="sm"
                  className="lg:hidden cursor-pointer"
                  aria-label="Open menu"
                  aria-expanded={mobileOpen}
                  onClick={() => setMobileOpen((v) => !v)}
                >
                  {mobileOpen ? (
                    <X className="h-5 w-5" />
                  ) : (
                    <Menu className="h-5 w-5" />
                  )}
                </Button>
              </>
            ) : (
              <>
                <div className="hidden items-center space-x-3 lg:flex">
                  <Link href="/login">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="font-semibold text-sm hover:bg-slate-100 cursor-pointer"
                    >
                      Login
                    </Button>
                  </Link>
                  {/* 👉 open choice dialog instead of direct link */}
                  <Button
                    size="sm"
                    className="text-sm font-semibold cursor-pointer"
                    onClick={() => setRegisterChoiceOpen(true)}
                  >
                    Register
                  </Button>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="lg:hidden cursor-pointer"
                  aria-label="Open menu"
                  aria-expanded={mobileOpen}
                  onClick={() => setMobileOpen((v) => !v)}
                >
                  {mobileOpen ? (
                    <X className="h-5 w-5" />
                  ) : (
                    <Menu className="h-5 w-5" />
                  )}
                </Button>
              </>
            )}

            {/* Mobile drawer */}
            {mobileOpen && (
              <MobileDrawer
                onClose={() => setMobileOpen(false)}
                onLogout={onLogout}
                userLoggedIn={!!user}
                pathname={pathname}
                onOpenRegisterChoice={() => {
                  setMobileOpen(false);
                  setRegisterChoiceOpen(true);
                }}
              />
            )}
          </div>
        </div>
      </nav>

      {/* Register choice dialog */}
      <AlertDialog
        open={registerChoiceOpen}
        onOpenChange={setRegisterChoiceOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <ShieldPlus className="w-5 h-5 text-primary" />
              Choose account type
            </AlertDialogTitle>
          </AlertDialogHeader>
          <div className="grid gap-2">
            <Button
              variant="outline"
              className="justify-start gap-2"
              onClick={() => {
                setRegisterChoiceOpen(false);
                router.push("/register?type=user");
              }}
            >
              <UserIcon className="w-4 h-4" />
              Register as User/Engineer
            </Button>
            <Button
              variant="outline"
              className="justify-start gap-2"
              onClick={() => {
                setRegisterChoiceOpen(false);
                router.push("/register?type=atp");
              }}
            >
              <UsersIcon className="w-4 h-4" />
              Register as ATP/ATeP
            </Button>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Close</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                router.push("/register?type=user");
              }}
            >
              Continue as User
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </header>
  );
}

function DesktopNav() {
  const pathname = usePathname();
  return (
    <div className="hidden items-center space-x-1 lg:flex">
      {navigation.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.name}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`group relative rounded-lg px-3 py-2 text-sm font-semibold cursor-pointer outline-none transition-colors ${
              active ? "text-slate-900" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <span>{item.name}</span>
            <span
              className={`pointer-events-none absolute left-3 right-3 -bottom-0.5 h-[2px] origin-left rounded bg-gradient-to-r from-indigo-500 to-cyan-400 transition-transform duration-200 ${
                active ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"
              }`}
            />
          </Link>
        );
      })}
    </div>
  );
}

function MobileDrawer({
  onClose,
  onLogout,
  userLoggedIn,
  pathname,
  onOpenRegisterChoice,
}: {
  onClose: () => void;
  onLogout: () => void;
  userLoggedIn: boolean;
  pathname: string | null;
  onOpenRegisterChoice: () => void;
}) {
  const navigation = [
    { name: "Home", href: "/" },
    { name: "About Us", href: "/about" },
    { name: "Courses", href: "/courses" },
    { name: "Certified Engineers", href: "/certified-engineers" },
    { name: "Certified ATP/ATeP", href: "/certified-atp-atep" },
    { name: "Events", href: "/events" },
    { name: "Contact", href: "/contact" },
  ];
  return (
    <div className="lg:hidden fixed right-0 top-0 z-50 h-full w-[300px] sm:w-[360px] bg-white shadow-2xl border-l">
      <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-white px-4 py-3">
        <span className="text-sm font-semibold text-slate-700">Menu</span>
        <Button variant="ghost" size="icon" onClick={onClose}>
          <X className="h-5 w-5" />
        </Button>
      </div>
      <div className="h-full overflow-y-auto px-4 py-4">
        <div className="flex flex-col space-y-1.5">
          {navigation.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.name}
                href={item.href}
                onClick={onClose}
                className={`rounded-md px-3 py-2 text-base font-medium transition-colors cursor-pointer hover:bg-gradient-to-r hover:from-indigo-50 hover:via-sky-50 hover:to-cyan-50 ${
                  active ? "bg-muted" : "text-foreground"
                }`}
              >
                {item.name}
              </Link>
            );
          })}
        </div>

        {userLoggedIn ? (
          <div className="mt-4 space-y-1.5">
            <Link
              href="/dashboard"
              onClick={onClose}
              className="flex items-center gap-2 rounded-md px-3 py-2 text-base hover:bg-muted/70 cursor-pointer"
            >
              <LayoutDashboard className="h-4 w-4" />
              <span>Dashboard</span>
            </Link>
            <Link
              href="/account"
              onClick={onClose}
              className="flex items-center gap-2 rounded-md px-3 py-2 text-base hover:bg-muted/70 cursor-pointer"
            >
              <UserIcon className="h-4 w-4" />
              <span>Account</span>
            </Link>
            <button
              onClick={onLogout}
              className="w-full text-left flex items-center gap-2 rounded-md px-3 py-2 text-base text-red-600 hover:bg-muted/70 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>Logout</span>
            </button>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Link href="/login" onClick={onClose}>
              <Button variant="outline" className="w-full cursor-pointer">
                Login
              </Button>
            </Link>
            <Button
              className="w-full cursor-pointer"
              onClick={onOpenRegisterChoice}
            >
              Register
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
