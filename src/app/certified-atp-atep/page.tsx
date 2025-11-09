"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import {
  MapPin,
  Search,
  ChevronLeft,
  ChevronRight,
  Building2,
  ExternalLink,
} from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type ApiCompany = {
  id: number;
  company: string;
  country: string;
  address: string;
  profile: string | null;
};

type ApiMeta = {
  page: number;
  size: number;
  total: number;
  pageCount: number;
  q: string;
  pageSizes: number[];
};

export default function CertifiedAtpAtep() {
  const router = useRouter();
  const sp = useSearchParams();

  // URL params
  const page = Number(sp.get("page") || 1);
  const size = Number(sp.get("size") || 10);
  const qFromUrl = sp.get("q") || "";

  // Local search state
  const [q, setQ] = useState(qFromUrl);
  useEffect(() => setQ(qFromUrl), [qFromUrl]);

  // Data
  const [list, setList] = useState<ApiCompany[]>([]);
  const [meta, setMeta] = useState<ApiMeta | null>(null);
  const [loading, setLoading] = useState(true);

  const buildApiUrl = () => `/api/certified-atp-atep?${sp.toString()}`;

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

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, size, qFromUrl]);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => {
      const u = new URLSearchParams(window.location.search);
      if (q.trim()) u.set("q", q.trim());
      else u.delete("q");
      u.set("page", "1");
      router.replace(`?${u.toString()}`);
    }, 350);
    return () => clearTimeout(t);
  }, [q, router]);

  const setParam = (k: string, v: string) => {
    const u = new URLSearchParams(sp.toString());
    if (!v) u.delete(k);
    else u.set(k, v);
    if (k !== "page") u.set("page", "1");
    router.replace(`?${u.toString()}`);
  };

  const resolveImageSrc = (path?: string | null) => {
    if (!path) return "/placeholder-company.png";
    if (path.startsWith("http")) return path;
    // assume relative to public/
    return path.startsWith("/") ? path : `/${path}`;
  };

  return (
    <div className="min-h-screen pt-16">
      {/* Hero */}
      <section className="py-20 bg-gradient-to-br from-sky-700 to-blue-800 text-white">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="text-4xl lg:text-5xl font-bold mb-6">
              Certified ATP/ATeP Companies
            </h1>
            <p className="text-xl text-white leading-relaxed">
              Discover officially authorized Training &amp; Testing Partners
              worldwide.
            </p>
          </div>
        </div>
      </section>

      {/* Controls */}
      <section className="py-8">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-4xl mx-auto">
            <Card className="bg-sky-600 shadow-sm border border-slate-200">
              <CardContent className="p-6 grid grid-cols-1 md:grid-cols-4 gap-4">
                {/* Search */}
                <div className="md:col-span-3">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      value={q}
                      onChange={(e) => setQ(e.target.value)}
                      placeholder="Search company, country, address…"
                      className="pl-10 ring-0 focus-visible:ring-2 focus-visible:ring-primary/40 transition-shadow"
                    />
                  </div>
                </div>

                {/* Page size */}
                <div>
                  <select
                    value={String(size)}
                    onChange={(e) => setParam("size", e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary bg-white"
                  >
                    {(meta?.pageSizes || [10, 20, 50, 100]).map((s) => (
                      <option key={s} value={s}>
                        {s} Results Per Page
                      </option>
                    ))}
                  </select>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Company List */}
      <section className="pb-20">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-4xl mx-auto space-y-4">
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
                  No matching companies found.
                </CardContent>
              </Card>
            )}

            {!loading &&
              list.map((c) => (
                <Card
                  key={c.id}
                  className="group relative rounded-2xl border border-transparent bg-clip-padding 
             before:absolute before:inset-0 before:rounded-2xl before:p-[1px]
             before:bg-gradient-to-br before:from-primary/30 before:via-sky-300/30 before:to-sky-300/30
             before:-z-10 hover:before:opacity-100 before:opacity-60
             bg-white/75 dark:bg-slate-950/70 backdrop-blur-md
             transition-all duration-300 hover:shadow-sm hover:-translate-y-[2px]"
                >
                  <CardContent className="p-6">
                    <div className="flex flex-col sm:flex-row gap-6 sm:items-center">
                      {/* Image */}
                      <div className="relative w-28 h-28">
                        <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-primary/40 to-accent/40 blur-sm opacity-60" />
                        <div className="relative w-full h-full rounded-2xl overflow-hidden border border-white/40 dark:border-white/10 shadow-md">
                          <Image
                            src={resolveImageSrc(c.profile)}
                            alt={c.company}
                            width={112}
                            height={112}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      </div>

                      {/* Info */}
                      <div className="flex-1 space-y-2">
                        <h3 className="text-2xl font-semibold tracking-tight">
                          {c.company}
                        </h3>
                        <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                          {c.country && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-5 h-5 text-red-600 " />
                              {c.country}
                            </span>
                          )}
                        </div>
                        {c.address && (
                          <p className="mt-1 text-sm text-muted-foreground/90 leading-relaxed">
                            {c.address}
                          </p>
                        )}
                        {c.address && (
                          <Button
                            asChild
                            size="sm"
                            variant="outline"
                            className="mt-3 rounded-full border-slate-300 bg-white/80 backdrop-blur
               hover:bg-white hover:shadow-md transition shadow-sm group"
                          >
                            <a
                              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                                `${c.address} ${c.country || ""}`
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Open ${c.company} on Google Maps`}
                              title="View on Google Maps"
                            >
                              View on Maps
                              <ExternalLink className="w-3.5 h-3.5 ml-2 opacity-60 group-hover:opacity-100 transition" />
                            </a>
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
          </div>

          {/* Pagination */}
          {meta && meta.pageCount > 1 && (
            <div className="max-w-4xl mx-auto mt-6 flex flex-col items-center gap-3">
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
