import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/prisma";
import {
  ArrowRight,
  BadgeDollarSign,
  CalendarDays,
  Clock,
  MapPin,
  Ticket,
  Users,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

function parseSlugId(slugId: string) {
  const i = slugId.lastIndexOf("-");
  if (i === -1) return { slug: slugId, idNum: null as number | null };
  const slug = slugId.slice(0, i);
  const n = Number(slugId.slice(i + 1));
  return Number.isFinite(n) ? { slug, idNum: n } : { slug, idNum: null };
}

function formatBadge(format: "ONSITE" | "ONLINE" | "HYBRID" | null) {
  if (!format) return null;
  if (format === "ONSITE") return "Onsite";
  if (format === "ONLINE") return "Online";
  return "Hybrid";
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
function formatMoney(price: any, currency?: string | null) {
  if (price == null) return "Free";
  const n = Number(price);
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: (currency || "USD") as any,
      maximumFractionDigits: 2,
    }).format(n);
  } catch {
    return `${n.toFixed(2)} ${currency || ""}`.trim();
  }
}

export const revalidate = 30;

export default async function EventPage({
  params,
}: {
  // 👇 Next.js async dynamic API: params is a Promise now
  params: Promise<{ slugId: string }>;
}) {
  const { slugId } = await params; // 👈 await it
  const { slug, idNum } = parseSlugId(slugId);

  const include = {
    eventticket: {
      where: { isActive: true },
      orderBy: { createdAt: "asc" as const },
    },
    eventmiscsection: {
      orderBy: [{ order: "asc" as const }, { createdAt: "asc" as const }],
    },
  };

  let event =
    idNum != null
      ? await prisma.event.findUnique({ where: { id: idNum }, include })
      : null;
  if (!event)
    event = await prisma.event.findUnique({ where: { slug }, include });
  if (!event || !event.isPublished) notFound();

  const when = formatDateRange(event.startsAt, event.endsAt, event.timezone);
  const where = composeLocation(event);
  const badge = formatBadge(event.format);

  return (
    <div className="min-h-screen pt-16">
      <section className="relative">
        <div className="relative h-[46vh] min-h-[360px] w-full">
          {event.imageUrl ? (
            <Image
              src={event.imageUrl}
              alt={event.title}
              fill
              className="object-cover"
              priority
            />
          ) : (
            <div className={`h-full w-full ${pastelBg(String(event.id))}`} />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/50 to-transparent" />
          <div className="absolute inset-x-0 bottom-0">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8">
              <div className="max-w-5xl pb-8">
                <div className="flex flex-wrap items-center gap-3 mb-3">
                  {badge && (
                    <Badge className="bg-primary text-primary-foreground">
                      {badge}
                    </Badge>
                  )}
                  <span className="inline-flex items-center gap-2 text-white/90 text-sm">
                    <Clock className="w-4 h-4" />
                    {when}
                  </span>
                  {where && (
                    <span className="inline-flex items-center gap-2 text-white/90 text-sm">
                      <MapPin className="w-4 h-4" />
                      {where}
                    </span>
                  )}
                </div>
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white drop-shadow">
                  {event.title}
                </h1>
                {event.subtitle && (
                  <p className="mt-2 text-lg text-white/90 max-w-3xl">
                    {event.subtitle}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="py-12">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 max-w-6xl mx-auto">
            <div className="lg:col-span-2 space-y-8">
              {(event.summary || event.description) && (
                <Card className="shadow-card">
                  <CardHeader>
                    <CardTitle className="text-2xl">Overview</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 text-muted-foreground">
                    {event.summary && (
                      <p className="text-base">{event.summary}</p>
                    )}
                    {event.description && (
                      <div className="prose max-w-none">
                        {event.description}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {event.eventticket.length > 0 && (
                <Card id="tickets" className="shadow-card">
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle className="text-2xl">Payment Details</CardTitle>
                    <BadgeDollarSign className="w-5 h-5 text-primary" />
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {event.eventticket.map((t) => (
                        <div
                          key={t.id}
                          className="rounded-2xl border p-5 hover:shadow-md transition"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Ticket className="w-4 h-4 text-primary" />
                              <h3 className="text-lg font-semibold">
                                {t.name}
                              </h3>
                            </div>
                            <div className="text-xl font-bold">
                              {formatMoney(t.price, t.currency)}
                            </div>
                          </div>
                          {t.includes && (
                            <p className="mt-3 text-sm text-muted-foreground">
                              {t.includes}
                            </p>
                          )}
                          <div className="mt-4 flex items-center justify-between text-sm">
                            {typeof t.capacity === "number" && (
                              <span className="text-muted-foreground inline-flex items-center gap-1">
                                <Users className="w-4 h-4" />
                                Capacity: {t.capacity}
                              </span>
                            )}
                            {t.salesUrl ? (
                              <Link
                                href={t.salesUrl}
                                className="inline-flex items-center gap-1 text-primary font-medium"
                              >
                                Proceed To Payment{" "}
                                <ArrowRight className="w-4 h-4" />
                              </Link>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {event.eventmiscsection.length > 0 && (
                <div className="space-y-6">
                  {event.eventmiscsection.map((sec) => (
                    <Card key={sec.id} className="shadow-card">
                      <CardHeader>
                        <CardTitle className="text-xl">{sec.title}</CardTitle>
                      </CardHeader>
                      <CardContent className="text-muted-foreground">
                        <div className="prose max-w-none">{sec.body}</div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>

            <aside className="lg:col-span-1">
              <div className="lg:sticky lg:top-24 space-y-6">
                <Card className="shadow-card">
                  <CardHeader>
                    <CardTitle className="text-xl">Event Details</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 text-sm text-muted-foreground">
                    <div className="flex items-start gap-3">
                      <CalendarDays className="w-4 h-4 mt-0.5" />
                      <div>
                        <div className="text-foreground font-medium">
                          Date & Time
                        </div>
                        <div>{when}</div>
                        {event.timezone && (
                          <div className="text-xs">
                            Timezone: {event.timezone}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <MapPin className="w-4 h-4 mt-0.5" />
                      <div>
                        <div className="text-foreground font-medium">Venue</div>
                        <div>{where || "TBD"}</div>
                        {event.mapUrl && (
                          <Link
                            href={event.mapUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary inline-flex items-center gap-1"
                          >
                            Click Here To View Map
                          </Link>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="text-foreground font-medium">Format</div>
                      <div>{badge || "TBD"}</div>
                    </div>

                    {typeof event.capacity === "number" && (
                      <div className="flex items-start gap-3">
                        <Users className="w-4 h-4 mt-0.5" />
                        <div>
                          <div className="text-foreground font-medium">
                            Capacity
                          </div>
                          <div>{event.capacity}</div>
                        </div>
                      </div>
                    )}

                    {event.contactEmail && (
                      <div>
                        <div className="text-foreground font-medium">
                          Contact
                        </div>
                        <a
                          href={`mailto:${event.contactEmail}`}
                          className="text-primary"
                        >
                          {event.contactEmail}
                        </a>
                      </div>
                    )}

                    {event.registrationUrl && (
                      <Link href={event.registrationUrl}>
                        <Button className="w-full mt-2">Register Now</Button>
                      </Link>
                    )}
                    {!event.registrationUrl && event.eventticket.length > 0 && (
                      <a href="/contact">
                        <Button className="w-full mt-2">
                          For Further Inquiry
                        </Button>
                      </a>
                    )}
                  </CardContent>
                </Card>
              </div>
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}
