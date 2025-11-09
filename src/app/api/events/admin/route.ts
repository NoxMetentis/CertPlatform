import { prisma } from "@/lib/prisma";
import type { event_format } from "@prisma/client";
import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET() {
  try {
    const items = await prisma.event.findMany({
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 50,
      select: {
        id: true,
        slug: true,
        title: true,
        subtitle: true,
        summary: true,
        startsAt: true,
        endsAt: true,
        timezone: true,
        format: true,
        isPublished: true,
      },
    });
    return NextResponse.json({ ok: true, items }, { status: 200 });
  } catch (err) {
    console.error("[ADMIN GET /api/events/admin] error:", err);
    return NextResponse.json(
      { ok: false, error: "Internal Server Error" },
      { status: 500 }
    );
  }
}

// CREATE
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      title,
      slug,
      subtitle = null,
      summary = null,
      description = null,
      startsAt = null,
      endsAt = null,
      timezone = null,
      format = null, // "ONSITE" | "ONLINE" | "HYBRID" | null
      imageUrl = null,
      venueName = null,
      addressLine1 = null,
      addressLine2 = null,
      city = null,
      state = null,
      postalCode = null,
      country = null,
      mapUrl = null,
      registrationUrl = null,
      contactEmail = null,
      capacity = null,
      isPublished = false,
    } = body || {};

    if (!title || !slug) {
      return NextResponse.json(
        { ok: false, error: "title and slug are required" },
        { status: 400 }
      );
    }

    // Optional: quick pre-check to avoid throwing
    const exists = await prisma.event.findUnique({ where: { slug } });
    if (exists) {
      return NextResponse.json(
        { ok: false, error: "Slug already exists. Choose a different slug." },
        { status: 409 }
      );
    }

    const starts = startsAt ? new Date(startsAt) : null;
    const ends = endsAt ? new Date(endsAt) : null;

    const created = await prisma.event.create({
      data: {
        slug,
        title,
        subtitle,
        summary,
        description,
        startsAt: starts,
        endsAt: ends,
        timezone,
        format: format ? (format as event_format) : null,
        imageUrl,
        venueName,
        addressLine1,
        addressLine2,
        city,
        state,
        postalCode,
        country,
        mapUrl,
        registrationUrl,
        contactEmail,
        capacity: capacity == null ? null : Number(capacity),
        isPublished: Boolean(isPublished),
      },
      select: { id: true },
    });

    return NextResponse.json({ ok: true, id: created.id }, { status: 201 });
  } catch (err: any) {
    // Prisma unique violation fallback (race conditions etc.)
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002" &&
      (err.meta as any)?.target?.includes?.("slug")
    ) {
      return NextResponse.json(
        { ok: false, error: "Slug already exists. Choose a different slug." },
        { status: 409 }
      );
    }

    console.error("[ADMIN POST /api/events/admin] error:", err);
    return NextResponse.json(
      { ok: false, error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
