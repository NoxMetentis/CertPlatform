"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  CheckCircle2,
  Layers,
  Loader2,
  Pencil,
  RefreshCw,
  Search,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";

type Row = {
  id: number;
  name: string;
  type: string;
  price: string;
  status: number; // 1|0
  domain: "IPv6" | "5G" | "IOT" | "OTHERS";
  domainKey: "IPV6" | "FIVE_G" | "IOT" | "OTHERS";
  eligibility_criteria: string;
  certificate_logo: string | null;
  sectionsCount: number;
};

type Meta = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasPrev: boolean;
  hasNext: boolean;
};

const fetcher = (url: string) =>
  fetch(url, { cache: "no-store" }).then((r) => r.json());

/** Normalize various DB values into a browser-usable URL */
function normalizeLogo(src?: string | null): string | null {
  if (!src) return null;
  const s = src.trim();

  // Already absolute http(s)
  if (/^https?:\/\//i.test(s)) return s;

  // Already rooted path
  if (s.startsWith("/")) return s;

  // Common cases: "uploads/..", "images/..", "cert-logos/.."
  return "/" + s;
}

export default function CertificatesNamesPage() {
  const sp = useSearchParams();
  const router = useRouter();

  // url params
  const q = sp.get("q") ?? "";
  const domain = sp.get("domain") ?? "All";
  const status = sp.get("status") ?? "all";
  const page = Number(sp.get("page") || 1);
  const pageSize = Number(sp.get("pageSize") || 200); // show "all" by default

  const [localQ, setLocalQ] = useState(q);
  useEffect(() => setLocalQ(q), [q]);

  const params = useMemo(() => {
    const u = new URLSearchParams();
    if (localQ.trim()) u.set("q", localQ.trim());
    u.set("domain", domain || "All");
    u.set("status", status || "all");
    u.set("page", String(page));
    u.set("pageSize", String(pageSize));
    return u.toString();
  }, [localQ, domain, status, page, pageSize]);

  const apiUrl = `/api/certificates/admin?${params}`;
  const { data, isLoading, mutate } = useSWR<{
    ok: boolean;
    data: Row[];
    meta: Meta;
  }>(apiUrl, fetcher);

  // debounce q → url
  useEffect(() => {
    const t = setTimeout(() => {
      const u = new URLSearchParams(window.location.search);
      if (localQ.trim()) u.set("q", localQ.trim());
      else u.delete("q");
      u.set("page", "1");
      if (!u.get("domain")) u.set("domain", "All");
      if (!u.get("status")) u.set("status", "all");
      if (!u.get("pageSize")) u.set("pageSize", "200");
      router.replace(`?${u.toString()}`, { scroll: false });
    }, 300);
    return () => clearTimeout(t);
  }, [localQ, router]);

  const setParam = (k: string, v: string) => {
    const u = new URLSearchParams(sp.toString());
    if (!v) u.delete(k);
    else u.set(k, v);
    if (k !== "page") u.set("page", "1");
    if (!u.get("pageSize")) u.set("pageSize", "200");
    router.replace(`?${u.toString()}`);
  };

  const rows = data?.data ?? [];

  const statusBadge = (s: number) => {
    const ok = s === 1;
    const Icon = ok ? CheckCircle2 : XCircle;
    const cls = ok
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : "bg-red-50 text-red-700 border-red-200";
    return (
      <Badge variant="outline" className={cls + " text-xs"}>
        <Icon className="w-3.5 h-3.5 mr-1" />
        {ok ? "Active" : "Inactive"}
      </Badge>
    );
  };

  const typeChip = (t?: string) => {
    const val = (t || "").toLowerCase();
    let cls =
      "bg-slate-100 text-slate-800 border border-slate-200 hover:bg-slate-50";
    if (val.includes("gold"))
      cls = "bg-yellow-100 text-yellow-900 border-yellow-300";
    else if (val.includes("silver"))
      cls = "bg-zinc-100 text-zinc-900 border-zinc-300";
    else if (val.includes("trainer"))
      cls = "bg-rose-100 text-rose-800 border-rose-300";
    return <Badge className={cls + " text-xs"}>{t || "Others"}</Badge>;
  };

  const domainChip = (d: Row["domain"]) => {
    let cls =
      "bg-slate-100 text-slate-800 hover:bg-slate-50 border border-slate-200";
    if (d === "IPv6")
      cls = "bg-emerald-100 text-emerald-800 border-emerald-200";
    else if (d === "5G")
      cls = "bg-fuchsia-100 text-fuchsia-800 border-fuchsia-200";
    else if (d === "IOT")
      cls = "bg-indigo-100 text-indigo-800 border-indigo-200";
    return <Badge className={cls + " text-xs"}>{d}</Badge>;
  };

  return (
    <div className="min-h-screen pt-4">
      <div className="container mx-auto px-4 sm:px-6">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              Certificates (Admin)
            </h1>
            <p className="text-sm text-muted-foreground">
              Browse all certificates. Click a row to preview & edit on one
              page.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => mutate()}>
              <RefreshCw className="w-4 h-4 mr-2" /> Refresh
            </Button>
            <Button asChild>
              <Link href="/dashboard/certificates/names/new">
                New Certificate
              </Link>
            </Button>
          </div>
        </div>

        {/* Filters */}
        <Card className="shadow-sm mb-4 p-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-6 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                value={localQ}
                onChange={(e) => setLocalQ(e.target.value)}
                placeholder="Search by name, type, price, eligibility…"
                className="pl-9 h-9 text-sm"
              />
            </div>

            <div className="md:col-span-3">
              <select
                className="w-full h-9 rounded-md border px-3 text-sm bg-background"
                value={domain || "All"}
                onChange={(e) => setParam("domain", e.target.value)}
              >
                {["All", "IPv6", "5G", "IOT", "OTHERS"].map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <select
                className="w-full h-9 rounded-md border px-3 text-sm bg-background"
                value={status || "all"}
                onChange={(e) => setParam("status", e.target.value)}
              >
                <option value="all">All Status</option>
                <option value="1">Active</option>
                <option value="0">Inactive</option>
              </select>
            </div>
          </div>
        </Card>

        {/* Compact list with meaningful columns only */}
        <div className="rounded-lg border overflow-hidden bg-white dark:bg-slate-950">
          {/* header */}
          <div className="grid grid-cols-12 gap-2 px-3 py-2 text-[12px] font-medium text-muted-foreground border-b">
            <div className="col-span-5">Certificate</div>
            <div className="col-span-2">Domain</div>
            <div className="col-span-2">Type / Price</div>
            <div className="col-span-3">Eligibility (preview)</div>
          </div>

          {isLoading && (
            <div className="px-3 py-6 text-sm text-muted-foreground flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading…
            </div>
          )}

          {!isLoading && rows.length === 0 && (
            <div className="px-3 py-6 text-sm text-muted-foreground">
              No certificates found.
            </div>
          )}

          {!isLoading &&
            rows.map((r) => {
              const logoSrc = normalizeLogo(r.certificate_logo);

              return (
                <button
                  key={r.id}
                  onClick={() =>
                    router.push(`/dashboard/certificates/names/${r.id}`)
                  }
                  className={[
                    "grid grid-cols-12 gap-2 w-full text-left px-3 py-3 border-b last:border-b-0",
                    "hover:bg-slate-50 focus:bg-slate-50 transition",
                  ].join(" ")}
                >
                  {/* Certificate */}
                  <div className="col-span-12 sm:col-span-5 min-w-0">
                    <div className="flex items-start gap-3">
                      {logoSrc ? (
                        <img
                          src={logoSrc}
                          alt={r.name}
                          className="h-9 w-9 rounded border object-cover bg-white"
                          loading="lazy"
                          onError={(e) => {
                            // fallback to icon-like blank if image fails
                            const target = e.currentTarget as HTMLImageElement;
                            target.style.display = "none";
                            const sib =
                              target.nextElementSibling as HTMLDivElement | null;
                            if (sib) sib.style.display = "flex";
                          }}
                        />
                      ) : null}
                      {/* fallback box (hidden if img loads) */}
                      <div
                        className="h-9 w-9 rounded border bg-slate-50 hidden items-center justify-center"
                        aria-hidden
                      >
                        <Layers className="w-4 h-4 text-muted-foreground" />
                      </div>

                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">
                          {r.name}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          {statusBadge(r.status)}
                          {/* inline edit pill */}
                          <span
                            onClick={(e) => {
                              e.stopPropagation();
                              router.push(
                                `/dashboard/certificates/names/${r.id}`
                              );
                            }}
                            className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-md border hover:bg-slate-100 cursor-pointer"
                            title="Edit certificate"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Domain */}
                  <div className="col-span-6 sm:col-span-2 text-sm flex items-center">
                    {domainChip(r.domain)}
                  </div>

                  {/* Type / Price */}
                  <div className="col-span-6 sm:col-span-2 text-sm flex items-center gap-2">
                    {typeChip(r.type)}
                    <span className="text-muted-foreground text-xs">•</span>
                    <span className="font-mono">{r.price || "—"}</span>
                  </div>

                  {/* Eligibility preview */}
                  <div className="col-span-12 sm:col-span-3 text-xs text-muted-foreground line-clamp-2">
                    {r.eligibility_criteria?.trim() || "—"}
                  </div>
                </button>
              );
            })}
        </div>

        {/* Optional: total summary */}
        {data?.meta && (
          <div className="mt-3 text-xs text-muted-foreground">
            Showing {rows.length} of {data.meta.total} total
          </div>
        )}
      </div>
    </div>
  );
}
