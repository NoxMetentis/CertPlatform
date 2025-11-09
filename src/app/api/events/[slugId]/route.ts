// app/api/events/[slugId]/route.ts
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

function parseSlugId(slugId: string): { slug: string; id: number | null } {
  // Only treat a trailing "-<digits>" as the id suffix.
  const i = slugId.lastIndexOf("-");
  if (i === -1) return { slug: slugId, id: null };

  const maybeId = slugId.slice(i + 1);
  if (/^\d+$/.test(maybeId)) {
    const num = Number(maybeId);
    return { slug: slugId.slice(0, i), id: Number.isNaN(num) ? null : num };
  }
  return { slug: slugId, id: null };
}

export const revalidate = 30;

export async function GET(
  _req: Request,
  { params }: { params: { slugId: string } }
) {
  try {
    const { slug, id } = parseSlugId(params.slugId);

    // Use your actual Prisma relation field names (you’ve used these elsewhere):
    const include = {
      eventticket: {
        where: { isActive: true },
        orderBy: { createdAt: "asc" as const },
      },
      eventmiscsection: {
        orderBy: [{ order: "asc" as const }, { createdAt: "asc" as const }],
      },
    };

    // 1) Try by numeric id (if present), else null
    let event = id
      ? await prisma.event.findUnique({
          where: { id }, // id is a number now
          include,
        })
      : null;

    // 2) Fallback to slug if not found (or no id)
    if (!event) {
      event = await prisma.event.findUnique({
        where: { slug },
        include,
      });
      // If your slug isn’t unique in the DB, swap to findFirst({ where: { slug }, include })
    }

    if (!event || !event.isPublished) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    // Serialize: map DB relation names => API names, coerce Decimal->string
    const serialized: any = {
      ...event,
      tickets: (event as any).eventticket.map((t: any) => ({
        ...t,
        price: t.price != null ? t.price.toString() : null,
      })),
      miscSections: (event as any).eventmiscsection,
    };

    // Remove raw relation keys from response
    delete serialized.eventticket;
    delete serialized.eventmiscsection;

    return NextResponse.json(serialized, { status: 200 });
  } catch (err) {
    console.error("[GET /api/events/:slugId] error:", err);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
