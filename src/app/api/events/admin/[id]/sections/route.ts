import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await ctx.params;
    const eid = Number(id);

    const body = await req.json();
    const { title, body: secBody = null } = body || {}; // ⬅ removed type
    if (!title?.trim()) {
      return NextResponse.json(
        { ok: false, error: "Section title is required" },
        { status: 400 }
      );
    }

    const max = await prisma.eventmiscsection.aggregate({
      where: { eventId: eid },
      _max: { order: true },
    });
    const nextOrder = (max._max.order ?? 0) + 1;

    const created = await prisma.eventmiscsection.create({
      data: {
        eventId: eid,
        title: title.trim(),
        body: secBody,
        order: nextOrder,
      },
      select: { id: true },
    });

    return NextResponse.json({ ok: true, id: created.id }, { status: 201 });
  } catch (err) {
    console.error("[ADMIN POST sections] error:", err);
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

    const { moveToTopId } = (await req.json()) || {};
    if (moveToTopId == null) {
      return NextResponse.json(
        { ok: false, error: "moveToTopId required" },
        { status: 400 }
      );
    }

    const sections = await prisma.eventmiscsection.findMany({
      where: { eventId: eid },
      orderBy: [{ order: "asc" }, { createdAt: "asc" }],
      select: { id: true, order: true },
    });

    const top = Number(moveToTopId);
    const ordered = [
      top,
      ...sections.map((s) => s.id).filter((sid) => sid !== top),
    ];

    await prisma.$transaction(
      ordered.map((sid, i) =>
        prisma.eventmiscsection.update({
          where: { id: sid },
          data: { order: i + 1 },
        })
      )
    );

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    console.error("[ADMIN PATCH sections reorder] error:", err);
    return NextResponse.json(
      { ok: false, error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
