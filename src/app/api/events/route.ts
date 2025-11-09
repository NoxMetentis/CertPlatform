// app/api/events/route.ts
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

type Scope = "upcoming" | "past" | "all";

function parseQuery(url: URL) {
  const scope = (url.searchParams.get("scope") || "all").toLowerCase() as Scope;
  const q = url.searchParams.get("q")?.trim() || "";
  const include = new Set(
    (url.searchParams.get("include") || "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
  const page = Math.max(1, Number(url.searchParams.get("page") || 1));
  const pageSize = Math.min(
    100,
    Math.max(1, Number(url.searchParams.get("pageSize") || 20))
  );
  return { scope, q, include, page, pageSize };
}

function serializeEvent(e: any) {
  return {
    ...e,
    tickets: e.eventticket
      ? e.eventticket.map((t: any) => ({
          ...t,
          price: t.price != null ? t.price.toString() : null,
        }))
      : undefined,
    miscSections: e.eventmiscsection ?? undefined,
  };
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const { scope, q, include, page, pageSize } = parseQuery(url);
    const now = new Date();

    // Build WHERE by scope
    const baseWhere: any = { isPublished: true };
    if (q) {
      baseWhere.AND = [
        ...(baseWhere.AND || []),
        {
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { summary: { contains: q, mode: "insensitive" } },
            { description: { contains: q, mode: "insensitive" } },
          ],
        },
      ];
    }

    let where: any = baseWhere;
    let orderBy: any[] = [];
    if (scope === "upcoming") {
      // Treat null startsAt as upcoming (TBD). Note: with ASC, NULLs sort first in many DBs.
      where = {
        ...baseWhere,
        OR: [{ startsAt: null }, { startsAt: { gte: now } }],
      };
      orderBy = [{ startsAt: "asc" as const }, { id: "asc" as const }];
    } else if (scope === "past") {
      where = { ...baseWhere, startsAt: { lt: now } };
      orderBy = [{ startsAt: "desc" as const }, { id: "desc" as const }];
    } else {
      // 'all' pagination is ambiguous (mixing upcoming & past in one page).
      return NextResponse.json(
        {
          error:
            "scope=all is not paginated. Use scope=past or scope=upcoming.",
        },
        { status: 400 }
      );
    }

    // Dynamic SELECT based on includes
    const baseSelect = {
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

    const select: any = {
      ...baseSelect,
      ...(include.has("tickets") && {
        eventticket: {
          where: { isActive: true },
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            name: true,
            price: true,
            currency: true,
            includes: true,
            capacity: true,
            salesUrl: true,
            isActive: true,
          },
        },
      }),
      ...(include.has("misc") && {
        eventmiscsection: {
          orderBy: [{ order: "asc" }, { createdAt: "asc" }],
          select: { id: true, title: true, body: true, order: true },
        },
      }),
    };

    const [items, total] = await prisma.$transaction([
      prisma.event.findMany({
        where,
        orderBy,
        skip: (page - 1) * pageSize,
        take: pageSize,
        select,
      }),
      prisma.event.count({ where }),
    ]);

    // If you want TBD (null startsAt) to sort LAST for upcoming,
    // run two queries instead (dated first, then nulls) and compose.
    // Left out here for simplicity.

    return NextResponse.json(
      {
        meta: {
          scope,
          q,
          page,
          pageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / pageSize)),
        },
        items: items.map(serializeEvent),
      },
      { status: 200 }
    );
  } catch (err) {
    console.error("[GET /api/events] error:", err);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
