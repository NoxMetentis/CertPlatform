import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await ctx.params;
    const eid = Number(id);
    const event = await prisma.event.findUnique({
      where: { id: eid },
      include: {
        eventticket: { orderBy: { createdAt: "asc" } },
        eventmiscsection: { orderBy: [{ order: "asc" }, { createdAt: "asc" }] },
      },
    });
    if (!event)
      return NextResponse.json(
        { ok: false, error: "Not found" },
        { status: 404 }
      );

    const serialized = {
      ...event,
      tickets: event.eventticket.map((t) => ({
        ...t,
        price: t.price != null ? t.price.toString() : null,
      })),
      miscSections: event.eventmiscsection,
    } as any;
    delete (serialized as any).eventticket;
    delete (serialized as any).eventmiscsection;

    return NextResponse.json({ ok: true, data: serialized }, { status: 200 });
  } catch (err) {
    console.error("[ADMIN GET /api/events/admin/:id] error:", err);
    return NextResponse.json(
      { ok: false, error: "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await ctx.params;
    const eid = Number(id);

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
      format = null,
      imageUrl = null,
      venueName = null,
      city = null,
      state = null,
      country = null,
      mapUrl = null,
      registrationUrl = null,
      contactEmail = null,
      capacity = null,
      isPublished = null,
    } = body || {};

    const data: any = {};
    if (title !== undefined) data.title = title;
    if (slug !== undefined) data.slug = slug; // unique may trigger P2002
    if (subtitle !== undefined) data.subtitle = subtitle;
    if (summary !== undefined) data.summary = summary;
    if (description !== undefined) data.description = description;
    if (startsAt !== undefined)
      data.startsAt = startsAt ? new Date(startsAt) : null;
    if (endsAt !== undefined) data.endsAt = endsAt ? new Date(endsAt) : null;
    if (timezone !== undefined) data.timezone = timezone || null;
    if (format !== undefined) data.format = format || null;
    if (imageUrl !== undefined) data.imageUrl = imageUrl || null;
    if (venueName !== undefined) data.venueName = venueName || null;
    if (city !== undefined) data.city = city || null;
    if (state !== undefined) data.state = state || null;
    if (country !== undefined) data.country = country || null;
    if (mapUrl !== undefined) data.mapUrl = mapUrl || null;
    if (registrationUrl !== undefined)
      data.registrationUrl = registrationUrl || null;
    if (contactEmail !== undefined) data.contactEmail = contactEmail || null;
    if (capacity !== undefined)
      data.capacity = capacity == null ? null : Number(capacity);
    if (isPublished !== undefined) data.isPublished = Boolean(isPublished);

    // Optional: if slug is being changed, pre-check
    if (slug !== undefined) {
      const exists = await prisma.event.findUnique({ where: { slug } });
      if (exists && exists.id !== eid) {
        return NextResponse.json(
          { ok: false, error: "Slug already exists. Choose a different slug." },
          { status: 409 }
        );
      }
    }

    const updated = await prisma.event.update({
      where: { id: eid },
      data,
      select: { id: true },
    });

    return NextResponse.json({ ok: true, id: updated.id }, { status: 200 });
  } catch (err: any) {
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

    console.error("[ADMIN PATCH /api/events/admin/:id] error:", err);
    return NextResponse.json(
      { ok: false, error: "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await ctx.params;
    const eid = Number(id);
    await prisma.$transaction([
      prisma.eventticket.deleteMany({ where: { eventId: eid } }),
      prisma.eventmiscsection.deleteMany({ where: { eventId: eid } }),
      prisma.event.delete({ where: { id: eid } }),
    ]);
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    console.error("[ADMIN DELETE /api/events/admin/:id] error:", err);
    return NextResponse.json(
      { ok: false, error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
