import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await ctx.params;
    const eid = Number(id);

    const body = await req.json();
    const {
      name,
      price = null,
      currency = null,
      includes = null,
      capacity = null,
      salesUrl = null,
      isActive = true,
    } = body || {};

    if (!name?.trim()) {
      return NextResponse.json(
        { ok: false, error: "Ticket name is required" },
        { status: 400 }
      );
    }

    const created = await prisma.eventticket.create({
      data: {
        // ❌ no custom string id; let DB handle (Int)
        eventId: eid,
        name: name.trim(),
        price:
          price == null || price === ""
            ? null
            : new Prisma.Decimal(price as any),
        currency,
        includes,
        capacity: capacity == null || capacity === "" ? null : Number(capacity),
        salesUrl,
        isActive: Boolean(isActive),
      },
      select: { id: true },
    });

    return NextResponse.json({ ok: true, id: created.id }, { status: 201 });
  } catch (err) {
    console.error("[ADMIN POST ticket] error:", err);
    return NextResponse.json(
      { ok: false, error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
