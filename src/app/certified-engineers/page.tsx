// app/certified-engineers/page.tsx
"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Check, ChevronLeft, ChevronRight, MapPin, Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { startTransition, useEffect, useMemo, useRef, useState } from "react";

type ApiUser = {
  userId: number;
  fullName: string;
  email: string;
  country: string;
  certCount: number;
  activeCount: number;
  expiredCount: number;
  certificates: Array<{
    applyId: number;
    certificateId: number;
    certificateName: string;
    certificateType: string;
    certificateDomain: string | null;
    expiryDate: string;
    certSerialNo: string | null;
    isExpired: boolean;
    isMatch: boolean;
  }>;
};

type ApiMeta = {
  page: number;
  size: number;
  totalUsers: number;
  pageCount: number;
  sort: string;
  q: string;
  domain: "All" | "IPv6" | "5G" | "IOT" | "OTHERS";
  certificateId: number | null;
  certificateName: string | null;
  domainOptions: string[];
  certOptionsByDomain: Record<
    string,
    Array<{ id: number; name: string; type: string }>
  >;
  pageSizes: number[];
};

const decodeHtml = (s?: string | null) => {
  if (!s) return "";
  const el = document.createElement("textarea");
  el.innerHTML = s;
  return el.value;
};

export default function CertifiedEngineers() {
  const router = useRouter();
  const sp = useSearchParams();

  // read straight from URL
  const page = Number(sp.get("page") || 1);
  const size = Number(sp.get("size") || 10);
  const sort = sp.get("sort") || "name-asc";
  const domain = (sp.get("domain") || "All") as ApiMeta["domain"];
  const certificateId = sp.get("certificateId")
    ? Number(sp.get("certificateId"))
    : null;
  const certificateNameFromUrl = sp.get("certificateName") || "";
  const qFromUrl = sp.get("q") || "";

  // --- Search box state with safe URL sync ---
  // initialize once from URL
  const [q, setQ] = useState(() => qFromUrl);
  const [isTyping, setIsTyping] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Only sync URL → input when not actively typing (e.g. back/forward nav)
  useEffect(() => {
    if (!isTyping && qFromUrl !== q) {
      setQ(qFromUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qFromUrl, isTyping]);

  // Debounce URL updates. Do NOT trim while typing; normalize on blur instead.
  useEffect(() => {
    const t = setTimeout(() => {
      const u = new URLSearchParams(sp.toString());
      if (q && q.length > 0) u.set("q", q);
      else u.delete("q");
      u.set("page", "1");

      // low-priority transition keeps typing smooth
      startTransition(() => {
        router.replace(`?${u.toString()}`, { scroll: false });
      });
    }, 350);
    return () => clearTimeout(t);
  }, [q, sp, router]);

  const handleBlur = () => {
    setIsTyping(false);
    const normalized = q.replace(/\s+/g, " ").trim();
    if (normalized !== q) setQ(normalized);
  };

  const [list, setList] = useState<ApiUser[]>([]);
  const [meta, setMeta] = useState<ApiMeta | null>(null);
  const [loading, setLoading] = useState(true);

  const buildApiUrl = () => `/api/certified-engineers?${sp.toString()}`;

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch(buildApiUrl(), { cache: "no-store" });
      const json = await res.json();
      setList(json?.data ?? []);
      setMeta(json?.meta ?? null);
    } finally {
      setLoading(false);
    }
  };

  // refetch when URL-driving params change (NOT local q)
  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, size, domain, certificateId, sort, qFromUrl]);

  // helper: set multiple params atomically
  const setParams = (
    pairs: Record<string, string | number | null | undefined>
  ) => {
    const u = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(pairs)) {
      if (v === undefined || v === null || String(v).length === 0) u.delete(k);
      else u.set(k, String(v));
    }
    if (!("page" in pairs)) u.set("page", "1");
    router.replace(`?${u.toString()}`);
  };

  const setParam = (k: string, v?: string | number | null) =>
    setParams({ [k]: v });

  const initials = (name: string) =>
    decodeHtml(name)
      .split(" ")
      .filter(Boolean)
      .map((n) => n[0]?.toUpperCase())
      .slice(0, 2)
      .join("");

  const typeClasses = (t?: string | null) => {
    const val = (decodeHtml(t ?? "") || "").toLowerCase().trim();
    if (val === "silver")
      return "bg-gradient-to-r from-zinc-200 to-zinc-300 text-zinc-800 border border-zinc-300";
    if (val === "gold")
      return "bg-gradient-to-r from-amber-300 to-amber-400 text-amber-950 border border-amber-400";
    if (val === "trainer") return "bg-rose-600 text-white";
    if (val === "platinum")
      return "bg-gradient-to-r from-slate-200 to-slate-300 text-slate-900 border border-slate-300";
    return "bg-blue-600 text-white";
  };

  const domainOptions = useMemo(
    () => meta?.domainOptions ?? ["All", "IPv6", "5G", "IOT", "OTHERS"],
    [meta?.domainOptions]
  );
  const certOptionsByDomain = meta?.certOptionsByDomain ?? {};

  const typePill = (type: string) => {
    const t = (type || "").toLowerCase();
    if (t === "gold")
      return "bg-yellow-100 text-yellow-900 border border-yellow-300 px-1 rounded";
    if (t === "silver")
      return "bg-slate-100 text-slate-900 border border-slate-300 px-1 rounded";
    if (t === "trainer")
      return "bg-rose-100 text-rose-900 border border-rose-300 px-1 rounded";
    return "bg-blue-100 text-blue-900 border border-blue-300 px-1 rounded";
  };

  // Trigger label reflects URL immediately
  const triggerLabel =
    domain === "All"
      ? "All domains"
      : certificateId && certificateNameFromUrl
        ? `${domain} / ${certificateNameFromUrl}`
        : domain;

  return (
    <div className="min-h-screen pt-16">
      {/* Header */}
      <section className="py-20 bg-gradient-to-br from-sky-700 to-blue-800 text-white">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="text-4xl lg:text-5xl font-bold mb-6">
              Certified Engineers
            </h1>
            <p className="text-xl text-white leading-relaxed">
              Find engineers certified in various technologies. Search by name,
              country, certificate,
              <span className="font-semibold"> serial number</span>, or domain.
            </p>
          </div>
        </div>
      </section>

      {/* Controls */}
      <section className="py-8">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-5xl mx-auto">
            <Card className="shadow-sm border border-slate-200">
              <CardContent className="p-6 grid grid-cols-1 md:grid-cols-8 gap-4">
                {/* Search */}
                <div className="md:col-span-5">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      ref={inputRef}
                      value={q}
                      onChange={(e) => setQ(e.target.value)}
                      onFocus={() => setIsTyping(true)}
                      onBlur={handleBlur}
                      placeholder="Search name, country, certificate, serial no…"
                      className="pl-10"
                    />
                  </div>
                </div>

                {/* Sort */}
                <div className="md:col-span-2">
                  <select
                    value={sort}
                    onChange={(e) => setParam("sort", e.target.value)}
                    className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-sky-500 dark:bg-slate-900 dark:border-slate-800"
                  >
                    <option value="name-asc">Name ↑</option>
                    <option value="name-desc">Name ↓</option>
                    <option value="certs-asc"># Certs ↑</option>
                    <option value="certs-desc"># Certs ↓</option>
                  </select>
                </div>

                {/* Page size */}
                <div className="md:col-span-0">
                  <select
                    value={String(size)}
                    onChange={(e) => setParam("size", e.target.value)}
                    className="block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-sky-500 dark:bg-slate-900 dark:border-slate-800"
                  >
                    <option value="10">10</option>
                    <option value="20">20</option>
                    <option value="50">50</option>
                    <option value="100">100</option>
                  </select>
                </div>

                {/* Domain → Certificate dropdown */}
                <div className="md:col-span-8">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="outline"
                        className="w-full justify-between"
                      >
                        {triggerLabel}
                      </Button>
                    </DropdownMenuTrigger>

                    <DropdownMenuContent
                      align="start"
                      sideOffset={8}
                      className="w-72"
                    >
                      <DropdownMenuLabel>
                        Domain → Certificate
                      </DropdownMenuLabel>
                      <DropdownMenuSeparator />

                      {/* All domains (clears both) */}
                      <DropdownMenuItem
                        onSelect={() => {
                          setParams({
                            domain: "All",
                            certificateId: null,
                            certificateName: null,
                          });
                        }}
                      >
                        <Check
                          className={`mr-2 h-4 w-4 ${
                            domain === "All" ? "opacity-100" : "opacity-0"
                          }`}
                        />
                        All domains
                      </DropdownMenuItem>

                      <DropdownMenuSeparator />

                      {/* Domains with cert submenus */}
                      {domainOptions
                        .filter((d) => d !== "All")
                        .map((d) => {
                          const isDomainSelected = domain === d;
                          const certs = certOptionsByDomain?.[d] ?? [];
                          return (
                            <DropdownMenuSub key={d}>
                              {/* Clicking the domain selects domain-only */}
                              <DropdownMenuSubTrigger
                                onClick={(e) => {
                                  e.preventDefault();
                                  setParams({
                                    domain: d,
                                    certificateId: null,
                                    certificateName: null,
                                  });
                                }}
                              >
                                <Check
                                  className={`mr-2 h-4 w-4 ${
                                    isDomainSelected && !certificateId
                                      ? "opacity-100"
                                      : "opacity-0"
                                  }`}
                                />
                                {d}
                              </DropdownMenuSubTrigger>

                              <DropdownMenuSubContent
                                sideOffset={8}
                                className="w-96 max-h-80 overflow-auto"
                              >
                                {certs.map((c) => {
                                  const isCertSelected =
                                    isDomainSelected && certificateId === c.id;
                                  return (
                                    <DropdownMenuItem
                                      key={c.id}
                                      onSelect={() => {
                                        setParams({
                                          domain: d,
                                          certificateId: c.id,
                                          certificateName: c.name,
                                        });
                                      }}
                                      title={c.name}
                                    >
                                      <Check
                                        className={`mr-2 h-4 w-4 ${
                                          isCertSelected
                                            ? "opacity-100"
                                            : "opacity-0"
                                        }`}
                                      />
                                      <span className="truncate">{c.name}</span>
                                      <span
                                        className={`ml-2 text-[10px] ${typePill(
                                          c.type
                                        )}`}
                                      >
                                        {c.type || "Others"}
                                      </span>
                                    </DropdownMenuItem>
                                  );
                                })}
                              </DropdownMenuSubContent>
                            </DropdownMenuSub>
                          );
                        })}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Directory list */}
      <section className="pb-20">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-5xl mx-auto space-y-4">
            {loading && (
              <Card className="border border-slate-200 shadow-sm">
                <CardContent className="p-6 text-center text-muted-foreground">
                  Loading…
                </CardContent>
              </Card>
            )}

            {!loading && list.length === 0 && (
              <Card className="border border-slate-200 shadow-sm">
                <CardContent className="p-6 text-center text-muted-foreground">
                  No matching engineers.
                </CardContent>
              </Card>
            )}

            {!loading &&
              list.map((u) => (
                <Card
                  key={u.userId}
                  className="group relative rounded-2xl border border-transparent bg-clip-padding 
                 before:absolute before:inset-0 before:rounded-2xl before:p-[1px]
                 before:bg-gradient-to-br before:from-slate-200/60 before:via-sky-300/30 before:to-sky-300/30
                 before:-z-10  
                 bg-white/75 dark:bg-slate-950/70 backdrop-blur-md
                 transition-all duration-300  hover:shadow-md"
                >
                  <CardContent className="p-6">
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-start gap-4">
                          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary/15 to-primary/5 flex items-center justify-center font-bold text-primary shadow-inner">
                            {initials(u.fullName)}
                          </div>

                          <div className="flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-semibold text-lg">
                                {decodeHtml(u.fullName)}
                              </h3>
                              <span className="text-sm text-muted-foreground">
                                •
                              </span>
                              <span className="text-sm text-muted-foreground">
                                {u.activeCount} active cert
                                {u.activeCount === 1 ? "" : "s"}
                                {u.expiredCount > 0 && (
                                  <>
                                    {" "}
                                    • {u.expiredCount} expired cert
                                    {u.expiredCount === 1 ? "" : "s"}
                                  </>
                                )}
                              </span>
                            </div>

                            <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                              {u.country && (
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="w-4 h-4" />
                                  {decodeHtml(u.country)}
                                </span>
                              )}
                            </div>

                            {/* Certificates */}
                            <div className="mt-4 grid gap-3">
                              {(() => {
                                // robust isMatch fallback in case API doesn’t set it
                                const calcMatch = (
                                  c: ApiUser["certificates"][number]
                                ) => {
                                  if (certificateId)
                                    return c.certificateId === certificateId;
                                  if (domain && domain !== "All")
                                    return c.certificateDomain === domain;
                                  return false;
                                };

                                const matched = u.certificates.filter(
                                  (c) => c.isMatch || calcMatch(c)
                                );
                                const others = u.certificates.filter(
                                  (c) => !(c.isMatch || calcMatch(c))
                                );

                                // If nothing matched (e.g., All domains), show all as full rows
                                if (matched.length === 0) {
                                  return u.certificates.map((c) => (
                                    <CertRow
                                      key={`all-${c.applyId}`}
                                      c={c}
                                      typeClasses={typeClasses}
                                    />
                                  ));
                                }

                                // Otherwise: matched on top, then "also has" full rows
                                return (
                                  <>
                                    {matched.map((c) => (
                                      <CertRow
                                        key={`m-${c.applyId}`}
                                        c={c}
                                        typeClasses={typeClasses}
                                      />
                                    ))}

                                    {others.length > 0 && (
                                      <div className="text-xs text-muted-foreground mt-1 ml-1">
                                        The user also has:
                                      </div>
                                    )}

                                    {others.map((c) => (
                                      <CertRow
                                        key={`o-${c.applyId}`}
                                        c={c}
                                        typeClasses={typeClasses}
                                      />
                                    ))}
                                  </>
                                );
                              })()}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
          </div>

          {/* Pagination */}
          {meta && meta.pageCount > 1 && (
            <div className="max-w-5xl mx-auto mt-6 flex flex-col items-center gap-3">
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setParam("page", String(Math.max(1, page - 1)))
                  }
                  disabled={loading || page <= 1}
                >
                  <ChevronLeft className="w-4 h-4 mr-1" /> Prev
                </Button>

                {Array.from({ length: meta.pageCount })
                  .map((_, i) => i + 1)
                  .filter((p) => {
                    if (p === 1 || p === meta.pageCount) return true;
                    if (Math.abs(p - page) <= 2) return true;
                    return false;
                  })
                  .map((p, idx, arr) => {
                    const prev = arr[idx - 1];
                    if (prev && p - prev > 1) {
                      return (
                        <span
                          key={`ellipsis-${p}`}
                          className="px-2 text-muted-foreground"
                        >
                          …
                        </span>
                      );
                    }
                    return (
                      <Button
                        key={p}
                        size="sm"
                        variant={p === page ? "default" : "outline"}
                        onClick={() => setParam("page", String(p))}
                        disabled={loading}
                      >
                        {p}
                      </Button>
                    );
                  })}

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setParam("page", String(Math.min(meta.pageCount, page + 1)))
                  }
                  disabled={loading || page >= meta.pageCount}
                >
                  Next <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </div>

              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <span>Go to page:</span>
                <Input
                  type="number"
                  min={1}
                  max={meta.pageCount}
                  defaultValue={page}
                  className="w-20 h-8"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      const target = Number(
                        (e.target as HTMLInputElement).value
                      );
                      if (target >= 1 && target <= meta.pageCount) {
                        setParam("page", String(target));
                      }
                    }
                  }}
                />
                <span className="ml-2">
                  of <strong>{meta.pageCount}</strong>
                </span>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function CertRow({
  c,
  typeClasses,
}: {
  c: ApiUser["certificates"][number];
  typeClasses: (t?: string | null) => string;
}) {
  return (
    <div
      className={[
        "relative rounded-xl border p-4 shadow-sm",
        "bg-gradient-to-br opacity-85",
        c.isExpired
          ? "from-white to-sky-50 border-rose-300/90"
          : "from-white to-sky-50 border-sky-200/70 dark:from-slate-950 dark:to-slate-900 dark:border-slate-800/70",
      ].join(" ")}
    >
      <span
        className={[
          "absolute left-0 top-4 h-8 w-[3px] rounded-full",
          "bg-gradient-to-b",
          c.isExpired
            ? "from-rose-500/70 to-red-400/70"
            : "from-sky-500/70 to-blue-400/70",
        ].join(" ")}
      />

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="font-medium">{decodeHtml(c.certificateName)}</div>
          </div>

          {c.certSerialNo && (
            <span className="inline-flex items-center rounded-md border shadow-xs bg-slate-100 px-1.5 mr-1 py-0.5 font-mono text-[12px] leading-none dark:bg-slate-900/70">
              Cert Serial No: {c.certSerialNo}
            </span>
          )}
        </div>

        <div className="flex items-center">
          <span
            className={[
              "inline-flex items-center shadow-sm justify-center",
              "h-6 min-w-[4.5rem] px-1 mr-2",
              "rounded-md text-xs font-semibold leading-none",
              "whitespace-nowrap max-w-[12rem] truncate",
              typeClasses(c.certificateType),
            ].join(" ")}
            title={decodeHtml(c.certificateType || "Others")}
          >
            {decodeHtml(c.certificateType || "Others")}
          </span>

          <span
            className={[
              "px-2 py-1 rounded-md text-xs font-medium border",
              c.isExpired
                ? "bg-red-100 text-red-700 border-red-300 dark:bg-red-900/60 dark:text-red-200"
                : "bg-sky-100/70 text-sky-900 border-sky-200/70 dark:bg-slate-900/60 dark:text-sky-200",
            ].join(" ")}
          >
            {c.isExpired
              ? `Expired ${c.expiryDate}`
              : `Expires ${c.expiryDate}`}
          </span>
        </div>
      </div>
    </div>
  );
}
