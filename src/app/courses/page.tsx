"use client";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";

import SpinnerDots from "@/components/SpinnerDots";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useMinSpinner } from "@/hooks/useMinSpinner";

// If you have a local placeholder image:
import Placeholder from "@/assets/placeholder.png";

/** UI labels shown to users */
type DomainLabel = "All" | "IPv6" | "5G" | "IOT" | "OTHERS";

/** What API might return (Prisma enum keys or labels) */
type ApiDomain = "IPV6" | "FIVE_G" | "IOT" | "OTHERS" | "IPv6" | "5G";

/** Map API -> UI label */
const apiToUiDomain: Record<ApiDomain, Exclude<DomainLabel, "All">> = {
  IPV6: "IPv6",
  IPv6: "IPv6",
  FIVE_G: "5G",
  "5G": "5G",
  IOT: "IOT",
  OTHERS: "OTHERS",
};

/** Map UI -> API filter (useful if your /api expects enum keys) */
const uiToApiFilter: Record<
  Exclude<DomainLabel, "All">,
  "IPv6" | "5G" | "IOT" | "OTHERS"
> = {
  IPv6: "IPv6",
  "5G": "5G",
  IOT: "IOT",
  OTHERS: "OTHERS",
};
const levelBadgeClass = (lvl?: string) => {
  switch ((lvl || "").toLowerCase()) {
    case "gold":
      // rich gold look
      return "bg-yellow-100 text-yellow-900 border border-yellow-300 shadow-[inset_0_0_0_1px_rgba(250,204,21,0.4)]";
    case "trainer":
      // red
      return "bg-red-100 text-red-800 border border-red-300";
    case "others":
      // blue
      return "bg-blue-100 text-blue-800 border border-blue-300";
    case "silver":
      // silver (cool gray)
      return "bg-slate-100 text-slate-800 border border-slate-300";
    default:
      return "bg-slate-100 text-slate-800 border border-slate-300";
  }
};

type UICourse = {
  id: number;
  title: string;
  description: string;
  level?: string;
  domain: Exclude<DomainLabel, "All">; // normalized label for UI
  price: string;
  code: string;
  slug: string;
  logo?: string | null;
  status: "Active" | "Inactive";
};

type ApiCourse = Omit<UICourse, "domain"> & { domain: ApiDomain };

type ApiResponse = {
  ok: boolean;
  data: ApiCourse[]; // normalize to UICourse[] after fetch
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasPrev: boolean;
  hasNext: boolean;
};

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export default function Courses() {
  const domains = ["All", "IPv6", "5G", "IOT", "OTHERS"] as const;
  const [selectedDomain, setSelectedDomain] = useState<DomainLabel>("All");
  const [page, setPage] = useState(1);
  const pageSize = 6;

  // Reset page when filter changes
  useEffect(() => setPage(1), [selectedDomain]);

  const apiUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (selectedDomain !== "All") {
      // Send what your API expects. If your /api/certificates accepts labels,
      // change uiToApiFilter[...] to "IPv6"/"5G" instead of enum keys.
      params.set(
        "domain",
        uiToApiFilter[selectedDomain as Exclude<DomainLabel, "All">]
      );
    }
    params.set("page", String(page));
    params.set("pageSize", String(pageSize));
    return `/api/certificates?${params.toString()}`;
  }, [selectedDomain, page]);

  const { data, error, isLoading } = useSWR<ApiResponse>(apiUrl, fetcher);
  const showLoader = useMinSpinner(isLoading, 600);

  /** Normalize API → UI shape */
  const courses: UICourse[] = useMemo(() => {
    if (!data?.data) return [];
    return data.data.map((c) => ({
      ...c,
      // Normalize domain from enum key/label to UI label ("IPv6"/"5G"/"IOT"/"OTHERS")
      domain: apiToUiDomain[c.domain],
    }));
  }, [data]);

  const totalPages = data?.totalPages ?? 1;

  const domainBadgeClass = (domain: UICourse["domain"] | string) => {
    switch (domain) {
      case "IPv6":
        return "bg-emerald-100 text-emerald-800 hover:bg-emerald-200";
      case "5G":
        return "bg-fuchsia-100 text-fuchsia-800 hover:bg-fuchsia-200";
      case "IOT":
        return "bg-indigo-100 text-indigo-800 hover:bg-indigo-200";
      case "OTHERS":
        return "bg-slate-100 text-slate-800 hover:bg-slate-200";
      default:
        return "bg-gray-100 text-gray-800 hover:bg-gray-200";
    }
  };

  return (
    <div className="min-h-screen pt-16">
      {/* Hero */}
      <section className="py-20 bg-gradient-to-br from-sky-700 to-blue-800 text-white">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative">
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="text-4xl lg:text-5xl font-bold mb-6">
              Professional Certification Courses
            </h1>
            <p className="text-xl text-white leading-relaxed">
              Advance your career with our comprehensive range of certification
              courses. Filter by domain to quickly find what fits your path.
            </p>
          </div>
        </div>
      </section>

      {/* Filters */}
      <section className="py-8 bg-background border-b">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <span className="text-sm text-muted-foreground">
              Filter by domain
            </span>
            <div className="w-56">
              <Select
                value={selectedDomain}
                onValueChange={(v: DomainLabel) => setSelectedDomain(v)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="All" />
                </SelectTrigger>
                <SelectContent>
                  {domains.map((d) => (
                    <SelectItem key={d} value={d}>
                      {d}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </section>

      {/* Cards */}
      <section className="py-20">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          {error && (
            <div className="py-12 text-center text-red-600 border rounded-lg">
              Failed to load courses: {String(error)}
            </div>
          )}

          <div className="relative">
            {!showLoader && !error && courses.length === 0 && (
              <div className="py-10 text-center text-muted-foreground">
                No courses found.
              </div>
            )}

            {showLoader ? (
              <SpinnerDots
                text="Loading Courses"
                textClassName="!text-base font-semibold text-sky-700"
                spinnerClassName="border-sky-600"
              />
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 items-stretch">
                  {courses.map((course) => (
                    <Card
                      key={course.id}
                      className="h-full flex flex-col shadow-card border-card-border hover:shadow-lg transition-smooth"
                    >
                      <CardHeader className="p-4">
                        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] items-start gap-4">
                          {/* Left: badges + title + code */}
                          <div className="min-w-0">
                            <div className="flex justify-between items-center mb-2 py-1 border-b border-slate-100">
                              <div className="flex items-center gap-2">
                                <Badge
                                  className={domainBadgeClass(course.domain)}
                                >
                                  {course.domain}
                                </Badge>
                                {course.level && (
                                  <Badge
                                    className={levelBadgeClass(course.level)}
                                  >
                                    {course.level}
                                  </Badge>
                                )}
                              </div>
                              <div className="flex items-center gap-1">
                                <span className="font-semibold text-sm text-slate-700">
                                  IPv6Forum Certified
                                </span>
                                <CheckCircle2 className="w-4 h-4 mr-0.5 fill-white stroke-green-600" />
                              </div>
                            </div>

                            <CardTitle
                              className="text-xl font-semibold leading-snug whitespace-normal break-words hyphens-auto"
                              title={course.title}
                            >
                              {course.title}
                            </CardTitle>

                            <p className="mt-1 text-xs text-muted-foreground truncate">
                              Status: {course.status}
                            </p>
                          </div>

                          {/* Right: logo */}
                          <div className="shrink-0 self-start">
                            <div className="relative w-24 sm:w-28 aspect-[5/4] p-1 bg-white">
                              <Image
                                src={course.logo || Placeholder}
                                alt={`${course.title} certificate logo`}
                                fill
                                className="object-contain"
                                sizes="112px"
                              />
                            </div>
                          </div>
                        </div>
                      </CardHeader>

                      <CardContent className="flex flex-col flex-1 space-y-4">
                        {/* <p className="text-muted-foreground line-clamp-3">
                          {course.description || "No description provided."}
                        </p> */}

                        <div className="mt-auto pt-2">
                          <Button asChild className="w-full group">
                            <Link href={`/courses/${course.slug}`}>
                              View Details
                              <ArrowRight className="w-4 h-4 ml-2 transition-transform group-hover:translate-x-0.5" />
                            </Link>
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>

                {/* Pagination */}
                <div className="mt-10 flex items-center justify-center gap-3">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page <= 1}
                  >
                    Prev
                  </Button>
                  <span className="text-sm text-muted-foreground">
                    Page {page} of {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={page >= totalPages}
                  >
                    Next
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
