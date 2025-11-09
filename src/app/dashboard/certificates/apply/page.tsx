"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext"; // to pass userId
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  Building2,
  Award,
  Search,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

type Institute = {
  id: number;
  name: string;
  company: string | null;
  country: string | null;
  status: number;
};

type CertOption = {
  id: number;
  name: string;
  type: string | null;
  price?: string;
  eligibility?: string;
  enabled: boolean;
};

type CertMeta = {
  page: number;
  size: number;
  total: number;
  pageCount: number;
  pageSizes: number[];
};

function uniqueById<T extends { id: number }>(arr: T[]): T[] {
  const seen = new Set<number>();
  const out: T[] = [];
  for (const x of arr) {
    if (!seen.has(x.id)) {
      seen.add(x.id);
      out.push(x);
    }
  }
  return out;
}

function typePill(typeRaw?: string | null) {
  const t = (typeRaw || "").trim().toLowerCase();
  if (t.includes("gold"))
    return {
      label: "Gold",
      cls: "bg-yellow-100 text-yellow-800 border border-yellow-300",
    };
  if (t.includes("silver"))
    return {
      label: "Silver",
      cls: "bg-gray-100 text-gray-800 border border-gray-300",
    };
  if (t.includes("trainer"))
    return { label: "Trainer", cls: "bg-rose-600 text-white" };
  if (t.includes("platinum"))
    return {
      label: "Platinum",
      cls: "bg-slate-200 text-slate-900 border border-slate-300",
    };
  return { label: "Others", cls: "bg-indigo-600 text-white" };
}

function parseEligibilityToBullets(s?: string): string[] {
  if (!s) return [];
  const cleaned = s
    .replace(/\r/g, "\n")
    .replace(/[•·●]/g, "\n")
    .replace(/;\s*/g, "\n")
    .replace(/,\s*(?=[A-Z0-9])/g, "\n");
  return cleaned
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => x.replace(/^[\-\*\u2022]+\s*/, ""))
    .slice(0, 12);
}

export default function ApplyCertificatePage() {
  const router = useRouter();
  const { user } = useAuth();
  const userId = user?.id;

  // Institutes
  const [institutes, setInstitutes] = useState<Institute[]>([]);
  const [instLoading, setInstLoading] = useState(true);
  const [instQuery, setInstQuery] = useState("");
  const [instituteId, setInstituteId] = useState<string>("");
  const [instError, setInstError] = useState<string | null>(null);
  const RAW_PREFERRED = "NLTVC Education Sdn Bhd";
  // Certificates
  const [certs, setCerts] = useState<CertOption[]>([]);
  const [certMeta, setCertMeta] = useState<CertMeta | null>(null);
  const [certLoading, setCertLoading] = useState(false);
  const [selectedCertId, setSelectedCertId] = useState<string>("");

  // Pagination state
  const page = certMeta?.page ?? 1;
  const pageCount = certMeta?.pageCount ?? 1;
  const size = certMeta?.size ?? 8;
  function normalize(s?: string | null) {
    return (s || "")
      .toLowerCase()
      .replace(/[.,]/g, "")
      .replace(/\b(sdn bhd|ltd|limited|inc|corp|co|s\/a|s\.a\.)\b/g, "") // strip common suffixes
      .replace(/\s+/g, " ")
      .trim();
  }
  const PREFERRED_NORM = normalize(RAW_PREFERRED);
  // Load institutes (enabled-only)
  useEffect(() => {
    let mounted = true;
    (async () => {
      setInstLoading(true);
      setInstError(null);
      try {
        const url = instQuery.trim()
          ? `/api/institutes?q=${encodeURIComponent(instQuery.trim())}`
          : `/api/institutes`;
        const res = await fetch(url, { cache: "no-store" });
        const json = await res.json();
        if (!mounted) return;

        if (!res.ok || !json?.ok) {
          setInstError(json?.error || "Failed to load institutes.");
          setInstitutes([]);
          return;
        }

        const rows: Institute[] = uniqueById(json.data || []);
        setInstitutes(rows);

        // Auto-select preferred (only if user hasn't picked yet)
        if (!instituteId && rows.length > 0) {
          const preferred = rows.find((i) => {
            const nm = normalize(i.name);
            const co = normalize(i.company);
            // prefer exact-ish first, then "includes"
            return (
              nm === PREFERRED_NORM ||
              co === PREFERRED_NORM ||
              nm.includes(PREFERRED_NORM) ||
              co.includes(PREFERRED_NORM)
            );
          });

          setInstituteId(String(preferred ? preferred.id : rows[0].id));
        }
      } catch (e: any) {
        if (!mounted) return;
        setInstError(e?.message || "Failed to load institutes.");
        setInstitutes([]);
      } finally {
        if (mounted) setInstLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [instQuery]);

  // Load certificates when institute changes OR pagination changes
  const fetchCerts = async (
    instId: string,
    pageParam: number = 1,
    sizeParam: number = size
  ) => {
    if (!instId) {
      setCerts([]);
      setCertMeta(null);
      setSelectedCertId("");
      return;
    }
    setCertLoading(true);
    try {
      const res = await fetch(
        `/api/institute-certificates?instituteId=${encodeURIComponent(
          instId
        )}&page=${pageParam}&size=${sizeParam}`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        setCerts([]);
        setCertMeta(null);
      } else {
        setCerts(uniqueById(json.data || []));
        setCertMeta(json.meta || null);
        setSelectedCertId("");
      }
    } catch {
      setCerts([]);
      setCertMeta(null);
    } finally {
      setCertLoading(false);
    }
  };

  useEffect(() => {
    fetchCerts(instituteId, 1, size);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [instituteId]);

  const filteredInstitutes = useMemo(() => {
    const q = instQuery.trim().toLowerCase();
    if (!q) return institutes;
    return institutes.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        (i.company || "").toLowerCase().includes(q) ||
        (i.country || "").toLowerCase().includes(q)
    );
  }, [institutes, instQuery]);

  const selectedInstitute = useMemo(
    () => institutes.find((i) => String(i.id) === instituteId) || null,
    [institutes, instituteId]
  );

  const canContinue = !!instituteId && !!selectedCertId;

  const handlePrev = () => {
    if (!certMeta || page <= 1) return;
    fetchCerts(instituteId, page - 1, size);
  };
  const handleNext = () => {
    if (!certMeta || page >= pageCount) return;
    fetchCerts(instituteId, page + 1, size);
  };
  const handlePageSize = (newSize: string) => {
    const s = parseInt(newSize, 10) || size;
    fetchCerts(instituteId, 1, s);
  };

  const handleContinue = () => {
    // push to upload placeholder with user + selections
    const params = new URLSearchParams({
      instituteId,
      certificateId: selectedCertId,
      ...(userId ? { userId: String(userId) } : {}),
    });
    router.push(`/dashboard/certificates/apply/upload?${params.toString()}`);
  };

  return (
    <div className="min-h-screen pt-6 pb-12">
      {/* gradient band */}
      <div className="mx-auto mb-6 max-w-6xl rounded-2xl bg-gradient-to-r from-sky-700 via-blue-700 to-indigo-700 p-[1px]">
        <div className="rounded-2xl bg-background px-5 py-6 sm:px-8">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
                Apply for a Certificate
              </h1>
              <p className="text-sm text-muted-foreground">
                Pick your ATP/ATeP and then choose an available certificate.
              </p>
            </div>
            <Button asChild variant="ghost">
              <Link href="/dashboard/certificates">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to My Certificates
              </Link>
            </Button>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 sm:px-6">
        <div className="mx-auto w-full max-w-6xl">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Institutes */}
            <Card className="lg:col-span-1 shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-primary" />
                  Select ATP/ATeP
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="relative">
                  {/* <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search by name, company, or country…"
                    value={instQuery}
                    onChange={(e) => setInstQuery(e.target.value)}
                    className="h-9 pl-9"
                  /> */}
                </div>

                <Select
                  value={instituteId}
                  onValueChange={(v) => setInstituteId(v)}
                  disabled={instLoading || !!instError}
                >
                  <SelectTrigger className="h-10">
                    <SelectValue
                      placeholder={
                        instLoading ? "Loading…" : "Choose an institute"
                      }
                    />
                  </SelectTrigger>
                  <SelectContent className="bg-background border shadow-xl rounded-md p-0">
                    <div className="max-h-72 overflow-y-auto divide-y">
                      {instError && (
                        <div className="p-3 text-sm text-red-600">
                          {instError}
                        </div>
                      )}
                      {!instError &&
                        filteredInstitutes.length === 0 &&
                        !instLoading && (
                          <div className="p-3 text-sm text-muted-foreground">
                            No institutes found.
                          </div>
                        )}
                      {!instError &&
                        filteredInstitutes.map((i) => (
                          <SelectItem
                            key={`inst-${i.id}`}
                            value={String(i.id)}
                            className="py-2 pr-2"
                          >
                            <div className="min-w-0">
                              <div className=" font-medium">{i.name}</div>
                              <div className=" text-xs text-muted-foreground">
                                {i.company || "—"}{" "}
                                {i.country ? `• ${i.country}` : ""}
                              </div>
                            </div>
                          </SelectItem>
                        ))}
                    </div>
                  </SelectContent>
                </Select>

                {selectedInstitute && (
                  <div className="rounded-md border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                    Selected: • {selectedInstitute.company || "—"}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Certificates */}
            <Card className="lg:col-span-2 shadow-sm">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <Award className="h-5 w-5 text-primary" />
                    Choose Certificate
                  </CardTitle>
                  {/* Page size */}
                  {certMeta && (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">
                        Per page
                      </span>
                      <Select
                        value={String(size)}
                        onValueChange={handlePageSize}
                      >
                        <SelectTrigger className="h-8 w-[90px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-background border shadow-md">
                          {certMeta.pageSizes.map((s) => (
                            <SelectItem key={s} value={String(s)}>
                              {s}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
              </CardHeader>

              <CardContent>
                {!instituteId ? (
                  <p className="text-sm text-muted-foreground">
                    Select an institute to see available certificates.
                  </p>
                ) : certLoading ? (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {[...Array(4)].map((_, i) => (
                      <div
                        key={i}
                        className="animate-pulse rounded-xl border p-4"
                      >
                        <div className="mb-2 h-5 w-40 rounded bg-muted" />
                        <div className="h-4 w-2/3 rounded bg-muted" />
                      </div>
                    ))}
                  </div>
                ) : certs.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No enabled certificates for this institute.
                  </p>
                ) : (
                  <>
                    <RadioGroup
                      value={selectedCertId}
                      onValueChange={(v) => setSelectedCertId(v)}
                      className="grid grid-cols-1 gap-4 sm:grid-cols-2"
                    >
                      {certs.map((c) => {
                        const pill = typePill(c.type);
                        const bullets = parseEligibilityToBullets(
                          c.eligibility
                        );

                        return (
                          <label
                            key={`cert-${c.id}`}
                            htmlFor={`cert-${c.id}`}
                            className="group relative cursor-pointer rounded-2xl border bg-white/100 dark:bg-slate-950/100 p-4 shadow-sm transition-all hover:shadow-lg focus-within:ring-2 focus-within:ring-primary"
                          >
                            <div className="flex items-start gap-3">
                              <RadioGroupItem
                                id={`cert-${c.id}`}
                                value={String(c.id)}
                                className="mt-1"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                  <h4 className=" font-semibold">{c.name}</h4>
                                  <span
                                    className={cn(
                                      "inline-flex h-5 items-center rounded-md px-2 text-xs font-semibold",
                                      pill.cls
                                    )}
                                  >
                                    {pill.label}
                                  </span>
                                </div>

                                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                  {c.price && (
                                    <Badge
                                      variant="outline"
                                      className="px-2 py-0.5"
                                    >
                                      Price: ${c.price}
                                    </Badge>
                                  )}
                                </div>

                                {bullets.length > 0 && (
                                  <>
                                    <div className="mt-3 text-xs font-semibold text-foreground/80">
                                      Eligibility Criteria
                                    </div>
                                    <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                                      {bullets.map((b, i) => (
                                        <li
                                          key={`elig-${c.id}-${i}`}
                                          className="leading-snug"
                                        >
                                          {b}
                                        </li>
                                      ))}
                                    </ul>
                                  </>
                                )}
                              </div>
                            </div>
                            <div className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-transparent group-hover:ring-primary/25" />
                          </label>
                        );
                      })}
                    </RadioGroup>

                    {/* Pagination */}
                    {certMeta && certMeta.pageCount > 1 && (
                      <div className="mt-4 flex flex-col items-center gap-2">
                        <div className="flex items-center gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={handlePrev}
                            disabled={page <= 1 || certLoading}
                            className="h-8"
                          >
                            <ChevronLeft className="mr-1 h-4 w-4" />
                            Prev
                          </Button>

                          {Array.from({ length: certMeta.pageCount })
                            .map((_, i) => i + 1)
                            .filter(
                              (p) =>
                                p === 1 ||
                                p === certMeta.pageCount ||
                                Math.abs(p - page) <= 2
                            )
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
                                  key={`p-${p}`}
                                  size="sm"
                                  variant={p === page ? "default" : "outline"}
                                  onClick={() =>
                                    fetchCerts(instituteId, p, size)
                                  }
                                  disabled={certLoading}
                                  className="h-8"
                                >
                                  {p}
                                </Button>
                              );
                            })}

                          <Button
                            variant="outline"
                            size="sm"
                            onClick={handleNext}
                            disabled={page >= pageCount || certLoading}
                            className="h-8"
                          >
                            Next
                            <ChevronRight className="ml-1 h-4 w-4" />
                          </Button>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {certMeta.total}{" "}
                          {certMeta.total === 1
                            ? "certificate"
                            : "certificates"}{" "}
                          • Page {page} of {pageCount}
                        </div>
                      </div>
                    )}
                  </>
                )}

                <div className="mt-6 flex items-center justify-end gap-2">
                  <Button variant="outline" asChild>
                    <Link href="/dashboard/certificates">Cancel</Link>
                  </Button>
                  <Button onClick={handleContinue} disabled={!canContinue}>
                    Continue
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
