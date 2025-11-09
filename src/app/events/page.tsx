import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/prisma";
import { ArrowRight, CalendarDays, Clock, History, MapPin } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

function eventPath(ev: { slug: string }) {
  return `/events/${ev.slug}`;
}
function composeLocation(ev: {
  format: "ONSITE" | "ONLINE" | "HYBRID" | null;
  venueName: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
}) {
  if (ev.format === "ONLINE") return "Online / Virtual";
  return [ev.venueName, ev.city, ev.state, ev.country]
    .filter(Boolean)
    .join(", ");
}
function formatBadge(ev: { format: "ONSITE" | "ONLINE" | "HYBRID" | null }) {
  if (!ev.format) return null;
  if (ev.format === "ONSITE") return "Onsite";
  if (ev.format === "ONLINE") return "Online";
  return "Hybrid";
}
function formatDateRange(
  startISO?: string | Date | null,
  endISO?: string | Date | null,
  tz?: string | null
) {
  if (!startISO) return "TBD";
  const start = new Date(startISO);
  const end = endISO ? new Date(endISO) : undefined;
  const d: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: tz || undefined,
  };
  const t: Intl.DateTimeFormatOptions = {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: tz || undefined,
  };
  const sd = new Intl.DateTimeFormat(undefined, d).format(start);
  const st = new Intl.DateTimeFormat(undefined, t).format(start);
  if (!end) return `${sd} • ${st}`;
  const same = start.toDateString() === end.toDateString();
  const et = new Intl.DateTimeFormat(undefined, t).format(end);
  const ed = new Intl.DateTimeFormat(undefined, d).format(end);
  return same ? `${sd} • ${st} – ${et}` : `${sd} • ${st} → ${ed} • ${et}`;
}
const PASTELS = [
  "bg-gradient-to-br from-lime-100 to-emerald-100",
  "bg-gradient-to-br from-sky-100 to-sky-400",
  "bg-gradient-to-br from-purple-100 to-pink-100",
  "bg-gradient-to-br from-rose-100 to-pink-100",
  "bg-gradient-to-br from-amber-100 to-orange-100",
  "bg-gradient-to-br from-emerald-100 to-teal-100",
  "bg-gradient-to-br from-sky-100 to-indigo-100",
  "bg-gradient-to-br from-violet-100 to-fuchsia-100",
];
function pastelBg(key: string) {
  let hash = 0;
  for (let i = 0; i < key.length; i++)
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return PASTELS[hash % PASTELS.length];
}
function getInt(
  v: string | string[] | undefined,
  def: number,
  min = 1,
  max = 1000
) {
  const s = Array.isArray(v) ? v[0] : v;
  const n = s ? parseInt(s, 10) : def;
  if (!Number.isFinite(n)) return def;
  return Math.max(min, Math.min(max, n));
}
function getStr(
  v: string | string[] | undefined,
  def: string,
  allowed?: string[]
) {
  const s = Array.isArray(v) ? v[0] : v;
  if (!s) return def;
  if (allowed && !allowed.includes(s)) return def;
  return s;
}
function withParam(
  searchParams: Record<string, string | string[] | undefined>,
  patch: Record<string, string | number | undefined>
) {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(searchParams)) {
    if (v == null) continue;
    u.set(k, Array.isArray(v) ? v[0] : v);
  }
  for (const [k, v] of Object.entries(patch)) {
    if (v == null) continue;
    u.set(k, String(v));
  }
  return `?${u.toString()}`;
}
function Pager({
  page,
  size,
  total,
  param,
  searchParams,
  align = "center",
}: {
  page: number;
  size: number;
  total: number;
  param: "up_page" | "past_page";
  searchParams: Record<string, string | string[] | undefined>;
  align?: "left" | "center" | "right";
}) {
  const last = Math.max(1, Math.ceil(total / size));
  if (last <= 1) return null;
  const canPrev = page > 1;
  const canNext = page < last;
  const justify =
    align === "left"
      ? "justify-start"
      : align === "right"
        ? "justify-end"
        : "justify-center";
  function withParamLocal(
    sp: Record<string, string | string[] | undefined>,
    patch: Record<string, string | number | undefined>
  ) {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) {
      if (v == null) continue;
      u.set(k, Array.isArray(v) ? v[0] : v);
    }
    for (const [k, v] of Object.entries(patch)) {
      if (v == null) continue;
      u.set(k, String(v));
    }
    return `?${u.toString()}`;
  }
  return (
    <div className={`mt-8 flex ${justify} items-center gap-2`}>
      <Link
        aria-disabled={!canPrev}
        className={`px-3 py-1 rounded border text-sm ${
          canPrev ? "hover:bg-accent" : "opacity-50 pointer-events-none"
        }`}
        href={withParamLocal(searchParams, { [param]: Math.max(1, page - 1) })}
      >
        ← Prev
      </Link>
      <span className="text-sm text-muted-foreground">
        Page {page} / {last}
      </span>
      <Link
        aria-disabled={!canNext}
        className={`px-3 py-1 rounded border text-sm ${
          canNext ? "hover:bg-accent" : "opacity-50 pointer-events-none"
        }`}
        href={withParamLocal(searchParams, {
          [param]: Math.min(last, page + 1),
        })}
      >
        Next →
      </Link>
    </div>
  );
}

export default async function EventsPage({
  searchParams,
}: {
  // 👇 Next.js async dynamic API: searchParams is a Promise now
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams; // 👈 await it

  const up_page = getInt(sp.up_page, 1, 1, 10_000);
  const up_size = getInt(sp.up_size, 5, 1, 50);
  const past_page = getInt(sp.past_page, 1, 1, 10_000);
  const past_size = getInt(sp.past_size, 6, 1, 50);
  const past_view = getStr(sp.past_view, "grid", ["grid", "list"]);

  const now = new Date();

  const select = {
    id: true,
    slug: true,
    title: true,
    subtitle: true,
    summary: true,
    description: true,
    startsAt: true,
    endsAt: true,
    timezone: true,
    format: true,
    imageUrl: true,
    venueName: true,
    city: true,
    state: true,
    country: true,
  } as const;

  const upcomingWhere: any = {
    isPublished: true,
    OR: [{ startsAt: null }, { startsAt: { gte: now } }],
  };
  const pastWhere: any = { isPublished: true, startsAt: { lt: now } };
  const upcomingOrder = [{ startsAt: "asc" as const }, { id: "asc" as const }];
  const pastOrder = [{ startsAt: "desc" as const }, { id: "desc" as const }];

  const [[upcomingRows, upcomingTotal], [pastRows, pastTotal]] =
    await Promise.all([
      prisma.$transaction([
        prisma.event.findMany({
          where: upcomingWhere,
          orderBy: upcomingOrder,
          skip: (up_page - 1) * up_size,
          take: up_size,
          select,
        }),
        prisma.event.count({ where: upcomingWhere }),
      ]),
      prisma.$transaction([
        prisma.event.findMany({
          where: pastWhere,
          orderBy: pastOrder,
          skip: (past_page - 1) * past_size,
          take: past_size,
          select,
        }),
        prisma.event.count({ where: pastWhere }),
      ]),
    ]);

  const [featured, ...upcoming] = upcomingRows;

  return (
    <div className="min-h-screen pt-16">
      {/* Hero */}
      <section className="py-20 bg-gradient-to-br from-sky-700 to-blue-800 text-white">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="text-4xl lg:text-5xl font-bold mb-6">Events</h1>
            <p className="text-xl text-white leading-relaxed">
              Upcoming sessions you can join, and highlights from previous
              events.
            </p>
          </div>
        </div>
      </section>

      {/* UPCOMING */}
      <section id="upcoming" className="py-16">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-12">
              <div className="flex items-center justify-center space-x-3 mb-4">
                <CalendarDays className="w-8 h-8 text-primary" />
                <h2 className="text-3xl lg:text-4xl font-bold">
                  Upcoming Events
                </h2>
              </div>
              <p className="text-lg text-muted-foreground">
                Join us at our upcoming events.
              </p>
            </div>

            {featured ? (
              <Link href={eventPath(featured)} className="group block mb-10">
                <Card className="shadow-card overflow-hidden border-0">
                  <div className="relative h-[360px] md:h-[480px]">
                    {featured.imageUrl ? (
                      <Image
                        src={featured.imageUrl}
                        alt={featured.title}
                        fill
                        className="object-cover"
                        priority
                        sizes="(max-width: 1024px) 100vw, 1200px"
                      />
                    ) : (
                      <div
                        className={`h-full w-full ${pastelBg(String(featured.id))}`}
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/40 to-transparent" />
                    <div className="absolute inset-0 p-6 sm:p-10 flex flex-col justify-end">
                      <div className="flex flex-wrap items-center gap-3 mb-3">
                        {formatBadge(featured) && (
                          <Badge className="text-sm">
                            {formatBadge(featured)}
                          </Badge>
                        )}
                        <span className="inline-flex items-center gap-2 text-sm text-primary-foreground/90">
                          <Clock className="w-4 h-4" />
                          {formatDateRange(
                            featured.startsAt,
                            featured.endsAt,
                            featured.timezone
                          )}
                        </span>
                        {composeLocation(featured) && (
                          <span className="inline-flex items-center gap-2 text-sm text-primary-foreground/90">
                            <MapPin className="w-4 h-4" />
                            {composeLocation(featured)}
                          </span>
                        )}
                      </div>
                      <h3 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-primary-foreground drop-shadow">
                        {featured.title}
                      </h3>
                      {featured.subtitle ? (
                        <p className="mt-2 text-base sm:text-lg text-primary-foreground/90 max-w-3xl">
                          {featured.subtitle}
                        </p>
                      ) : featured.summary ? (
                        <p className="mt-2 text-base sm:text-lg text-primary-foreground/90 max-w-3xl">
                          {featured.summary}
                        </p>
                      ) : null}
                      <div className="mt-4 inline-flex items-center gap-2 text-primary-foreground">
                        <span className="font-medium">View details</span>
                        <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-0.5" />
                      </div>
                    </div>
                  </div>
                </Card>
              </Link>
            ) : (
              <p className="text-center text-muted-foreground mb-10">
                No upcoming events right now. Check back soon.
              </p>
            )}

            {upcoming.length > 0 && (
              <div className="space-y-6">
                {upcoming.map((ev) => {
                  const badge = formatBadge(ev);
                  const location = composeLocation(ev);
                  const desc = ev.summary ?? ev.description ?? "";
                  return (
                    <Link
                      key={ev.id}
                      href={eventPath(ev)}
                      className="group block"
                    >
                      <Card className="shadow-card hover:translate-y-[-2px] transition">
                        <div className="grid grid-cols-1 md:grid-cols-[360px_1fr]">
                          <div className="relative h-56 md:h-full">
                            {ev.imageUrl ? (
                              <Image
                                src={ev.imageUrl}
                                alt={ev.title}
                                fill
                                className="object-cover rounded-t-lg md:rounded-tr-none md:rounded-l-lg"
                                sizes="(max-width: 768px) 100vw, 360px"
                              />
                            ) : (
                              <div
                                className={`h-full w-full rounded-t-lg md:rounded-tr-none md:rounded-l-lg ${pastelBg(
                                  String(ev.id)
                                )}`}
                              />
                            )}
                          </div>
                          <div>
                            <CardHeader className="pb-2">
                              <div className="flex items-start justify-between gap-3">
                                <CardTitle className="text-2xl leading-tight">
                                  {ev.title}
                                </CardTitle>
                                {badge && <Badge>{badge}</Badge>}
                              </div>
                              {ev.venueName && (
                                <p className="mt-1 text-sm text-muted-foreground">
                                  <span className="inline-flex items-center gap-2">
                                    <MapPin className="w-4 h-4" />
                                    {ev.venueName}
                                  </span>
                                </p>
                              )}
                            </CardHeader>
                            <CardContent className="space-y-4">
                              {desc && (
                                <p className="text-base text-muted-foreground">
                                  {desc}
                                </p>
                              )}
                              <div className="flex flex-wrap items-center gap-5 text-sm text-muted-foreground">
                                <div className="flex items-center gap-2">
                                  <Clock className="w-4 h-4" />
                                  <span>
                                    {formatDateRange(
                                      ev.startsAt,
                                      ev.endsAt,
                                      ev.timezone
                                    )}
                                  </span>
                                </div>
                                {location && (
                                  <div className="flex items-center gap-2">
                                    <MapPin className="w-4 h-4" />
                                    <span>{location}</span>
                                  </div>
                                )}
                              </div>
                              <div className="inline-flex items-center gap-2 text-primary">
                                <span>View details</span>
                                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                              </div>
                            </CardContent>
                          </div>
                        </div>
                      </Card>
                    </Link>
                  );
                })}
              </div>
            )}

            <Pager
              page={up_page}
              size={up_size}
              total={upcomingTotal}
              param="up_page"
              searchParams={sp}
              align="center"
            />
          </div>
        </div>
      </section>

      {/* PAST */}
      <section id="past" className="py-20 bg-section-bg">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-10">
              <div className="flex items-center justify-center space-x-3 mb-3">
                <History className="w-8 h-8 text-primary" />
                <h2 className="text-3xl lg:text-4xl font-bold">
                  Previous Events
                </h2>
              </div>
              <p className="text-lg text-muted-foreground">
                Browse highlights from what you missed.
              </p>
            </div>

            {pastRows.length === 0 ? (
              <p className="text-center text-muted-foreground">
                No past events yet.
              </p>
            ) : (
              <>
                {/* View toggle */}
                <div className="mb-6 flex items-center justify-end gap-2">
                  <Link
                    href={withParam(sp, { past_view: "grid" })}
                    className={`rounded-md border px-3 py-1.5 text-sm transition ${
                      past_view === "grid"
                        ? "bg-accent text-foreground"
                        : "hover:bg-accent/60 text-muted-foreground"
                    }`}
                  >
                    Grid
                  </Link>
                  <Link
                    href={withParam(sp, { past_view: "list" })}
                    className={`rounded-md border px-3 py-1.5 text-sm transition ${
                      past_view === "list"
                        ? "bg-accent text-foreground"
                        : "hover:bg-accent/60 text-muted-foreground"
                    }`}
                  >
                    List
                  </Link>
                </div>

                {past_view === "grid" ? (
                  /* ---------- GRID VIEW ---------- */
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {pastRows.map((ev) => {
                      const badge = formatBadge(ev);
                      const location = composeLocation(ev);
                      const desc = ev.summary ?? ev.description ?? "";
                      return (
                        <Link
                          key={ev.id}
                          href={eventPath(ev)}
                          className="group"
                        >
                          <Card className="h-full shadow-card transition hover:-translate-y-0.5">
                            <div className="relative aspect-[16/10]">
                              {ev.imageUrl ? (
                                <Image
                                  src={ev.imageUrl}
                                  alt={ev.title}
                                  fill
                                  className="object-cover rounded-t-lg"
                                  sizes="(max-width: 1024px) 100vw, 480px"
                                  loading="lazy"
                                />
                              ) : (
                                <div
                                  className={`h-full w-full rounded-t-lg ${pastelBg(String(ev.id))}`}
                                />
                              )}
                            </div>

                            <CardHeader className="pb-2">
                              <div className="flex items-start justify-between gap-3">
                                <CardTitle className="text-lg leading-snug">
                                  {ev.title}
                                </CardTitle>
                                {badge && (
                                  <Badge className="whitespace-nowrap">
                                    {badge}
                                  </Badge>
                                )}
                              </div>
                              {(ev.venueName || location) && (
                                <p className="mt-1 text-sm text-muted-foreground inline-flex items-center gap-2">
                                  <MapPin className="w-4 h-4" />
                                  {ev.venueName ?? location}
                                </p>
                              )}
                            </CardHeader>

                            <CardContent className="space-y-3">
                              {desc && (
                                <p className="text-sm text-muted-foreground line-clamp-3">
                                  {desc}
                                </p>
                              )}
                              <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-muted-foreground">
                                <span className="inline-flex items-center gap-2">
                                  <Clock className="w-4 h-4" />
                                  {formatDateRange(
                                    ev.startsAt,
                                    ev.endsAt,
                                    ev.timezone
                                  )}
                                </span>
                                {location && !ev.venueName && (
                                  <span className="inline-flex items-center gap-2">
                                    <MapPin className="w-4 h-4" />
                                    {location}
                                  </span>
                                )}
                              </div>
                              <div className="inline-flex items-center gap-2 text-primary">
                                <span className="font-medium">
                                  View details
                                </span>
                                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                              </div>
                            </CardContent>
                          </Card>
                        </Link>
                      );
                    })}
                  </div>
                ) : (
                  /* ---------- LIST VIEW ---------- */
                  <div className="space-y-6">
                    {pastRows.map((ev) => {
                      const badge = formatBadge(ev);
                      const location = composeLocation(ev);
                      const desc = ev.summary ?? ev.description ?? "";
                      return (
                        <Link
                          key={ev.id}
                          href={eventPath(ev)}
                          className="group block"
                        >
                          <Card className="shadow-card transition hover:-translate-y-0.5">
                            <div className="grid grid-cols-1 md:grid-cols-[280px_1fr]">
                              <div className="relative h-44 md:h-full">
                                {ev.imageUrl ? (
                                  <Image
                                    src={ev.imageUrl}
                                    alt={ev.title}
                                    fill
                                    className="object-cover rounded-t-lg md:rounded-tr-none md:rounded-l-lg"
                                    sizes="(max-width: 768px) 100vw, 280px"
                                    loading="lazy"
                                  />
                                ) : (
                                  <div
                                    className={`h-full w-full rounded-t-lg md:rounded-tr-none md:rounded-l-lg ${pastelBg(
                                      String(ev.id)
                                    )}`}
                                  />
                                )}
                              </div>

                              <div className="flex flex-col">
                                <CardHeader className="pb-2">
                                  <div className="flex items-start justify-between gap-3">
                                    <CardTitle className="text-xl leading-snug">
                                      {ev.title}
                                    </CardTitle>
                                    {badge && (
                                      <Badge className="whitespace-nowrap">
                                        {badge}
                                      </Badge>
                                    )}
                                  </div>
                                  {(ev.venueName || location) && (
                                    <p className="mt-1 text-sm text-muted-foreground inline-flex items-center gap-2">
                                      <MapPin className="w-4 h-4" />
                                      {ev.venueName ?? location}
                                    </p>
                                  )}
                                </CardHeader>

                                <CardContent className="flex-1 flex flex-col gap-3">
                                  {desc && (
                                    <p className="text-sm md:text-base text-muted-foreground line-clamp-3">
                                      {desc}
                                    </p>
                                  )}
                                  <div className="mt-auto flex flex-wrap items-center gap-5 text-sm text-muted-foreground">
                                    <span className="inline-flex items-center gap-2">
                                      <Clock className="w-4 h-4" />
                                      {formatDateRange(
                                        ev.startsAt,
                                        ev.endsAt,
                                        ev.timezone
                                      )}
                                    </span>
                                    {location && !ev.venueName && (
                                      <span className="inline-flex items-center gap-2">
                                        <MapPin className="w-4 h-4" />
                                        {location}
                                      </span>
                                    )}
                                    <span className="inline-flex items-center gap-2 text-primary">
                                      <span className="font-medium">
                                        View details
                                      </span>
                                      <ArrowRight className="w-4 h-4" />
                                    </span>
                                  </div>
                                </CardContent>
                              </div>
                            </div>
                          </Card>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </>
            )}

            <Pager
              page={past_page}
              size={past_size}
              total={pastTotal}
              param="past_page"
              searchParams={sp}
              align="center"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
