// src/app/courses/[slug]/page.tsx
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { idFromSlug } from "@/lib/slug";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { CheckCircle2, Shield, ArrowRight } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import Placeholder from "@/assets/placeholder.png";

type Section = {
  id: number;
  title: string;
  content: string | null;
  content_json: unknown | null;
  type:
    | "INTRO"
    | "LEARNING_OUTCOMES"
    | "PREREQS"
    | "HANDS_ON"
    | "CUSTOM"
    | null;
  order_index: number;
};

type DetailResp = {
  ok: boolean;
  data?: {
    id: number;
    title: string;
    description: string;
    price: string;
    type: string | null;
    status: number;
    level: "Silver" | "Gold" | "Trainer" | "Others";
    code: string;
    slug: string;
    certificate_logo: string | null;
    sections: Section[];
    eligibility_criteria?: string | null;
  };
  error?: string;
};
function EligibilityList({ text }: { text?: string | null }) {
  if (!text?.trim()) return <span className="text-muted-foreground">—</span>;

  // split on newlines, semicolons, or bullet characters
  const items = text
    .split(/\r?\n|;|•/g)
    .map((s) => s.trim())
    .filter(Boolean);

  if (items.length === 0)
    return <span className="text-muted-foreground">—</span>;

  return (
    <ul className="mt-1 space-y-2">
      {items.map((line, i) => (
        <li key={i} className="flex items-start gap-2">
          <CheckCircle2 className="mt-0.5 h-4 w-4 text-green-600 shrink-0" />
          <span className="text-sm leading-relaxed">{line}</span>
        </li>
      ))}
    </ul>
  );
}
function levelStyles(level?: string) {
  switch (level) {
    case "Gold":
      return "bg-yellow-100 text-yellow-800 hover:bg-yellow-200";
    case "Silver":
      return "bg-gray-100 text-slate-800 hover:bg-gray-200";
    case "Trainer":
      return "bg-red-100 text-red-800 hover:bg-red-200";
    default:
      return "bg-blue-100 text-blue-800 hover:bg-blue-200";
  }
}

export default async function CourseDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!slug) return notFound();

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  const base = `${proto}://${host}`;

  const res = await fetch(
    `${base}/api/certificates/${encodeURIComponent(slug)}`,
    {
      cache: "no-store",
    }
  );
  if (!res.ok) return notFound();

  const json: DetailResp = await res.json();
  if (!json.ok || !json.data) return notFound();

  const course = json.data;
  const id = idFromSlug(slug);
  const querylink = `${base}/contact`;

  const sections = [...(course.sections ?? [])].sort(
    (a, b) => (a.order_index ?? 0) - (b.order_index ?? 0)
  );

  return (
    <div className="min-h-screen pt-16">
      {/* Hero */}
      <section className="relative isolate overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-sky-50" />
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
            <div>
              <div className="flex items-center gap-3 mb-3">
                <Badge className={levelStyles(course.level)}>
                  {course.level}
                </Badge>
                <div className="flex items-center gap-2 text-green-700">
                  <CheckCircle2 className="w-5 h-5" />
                  <span className="font-medium">IPv6Forum Certified</span>
                </div>
              </div>
              <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
                {course.title}
                {course.level !== "Others" ? ` (${course.level})` : ""}
              </h1>
              <div className="mt-3 \flex flex-wrap items-center gap-4 text-sm text-black">
                <span className="inline-flex items-center gap-1">
                  <Shield className="w-4 h-4" />
                  <span className="font-semibold">Status:</span>&nbsp;
                  {course.status === 1 ? "Active" : "Inactive"}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-center mr-10 ">
              <div className="relative h-25 w-40">
                <Image
                  src={course.certificate_logo || Placeholder}
                  alt="Certificate Logo"
                  fill
                  className="object-contain"
                  sizes="160px"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Content */}
      <section className="py-10">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Main */}
            <div className="lg:col-span-2 space-y-8">
              {/* Introduction from certificates.description */}

              {/* Dynamic sections from certificate_detail_sections */}
              {sections.length === 0 ? (
                <Card>
                  <CardHeader>
                    <CardTitle>Course Details</CardTitle>
                  </CardHeader>
                  <CardContent className="text-muted-foreground">
                    No additional sections have been added for this course yet.
                  </CardContent>
                </Card>
              ) : (
                sections.map((s) => (
                  <Card key={s.id}>
                    <CardHeader>
                      <CardTitle>{s.title || "Untitled Section"}</CardTitle>
                    </CardHeader>
                    <CardContent className="prose max-w-none whitespace-pre-line">
                      {s.content?.trim() ? (
                        s.content
                      ) : s.content_json ? (
                        <pre className="text-xs overflow-x-auto">
                          {JSON.stringify(s.content_json, null, 2)}
                        </pre>
                      ) : (
                        "No content provided."
                      )}
                    </CardContent>
                  </Card>
                ))
              )}
            </div>

            {/* Sidebar */}
            <aside className="lg:col-span-1">
              <Card>
                <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 space-y-0">
                  <div className="min-w-0">
                    <CardTitle className="truncate">
                      Quick Information
                    </CardTitle>
                    {/* Optional helper line */}
                    {/* <CardDescription className="truncate">Key details at a glance</CardDescription> */}
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  {/* Definition-list style rows */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-4">
                    <div className="sm:col-span-1 text-muted-foreground text-sm">
                      Course Name
                    </div>
                    <div className="sm:col-span-2 font-semibold text-sm break-words">
                      {course.title}
                    </div>

                    <div className="sm:col-span-1 text-muted-foreground text-sm">
                      Level
                    </div>
                    <div className="sm:col-span-2 font-semibold text-sm">
                      {course.level}
                    </div>
                    <Separator className="col-span-3" />
                    <div className="sm:col-span-1 text-muted-foreground text-sm">
                      Eligibility Criteria
                    </div>
                    <div className="sm:col-span-2">
                      <EligibilityList text={course.eligibility_criteria} />
                    </div>
                  </div>

                  <div className="pt-2">
                    <Link href={`${base}/contact`} className="block">
                      <Button className="w-full group" size="sm">
                        For Further Enquiry
                        <ArrowRight className="w-4 h-4 ml-2 transition-transform group-hover:translate-x-0.5" />
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}
