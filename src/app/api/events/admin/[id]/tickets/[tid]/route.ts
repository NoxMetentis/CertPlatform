import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string; tid: string }> }
) {
  try {
    const { tid } = await ctx.params;
    const tidNum = Number(tid);

    const body = await req.json();
    const { name, price, currency, includes, capacity, salesUrl, isActive } =
      body || {};

    const data: any = {};
    if (name !== undefined) data.name = name;
    if (price !== undefined)
      data.price = price == null ? null : new Prisma.Decimal(price as any);
    if (currency !== undefined) data.currency = currency;
    if (includes !== undefined) data.includes = includes;
    if (capacity !== undefined)
      data.capacity = capacity == null ? null : Number(capacity);
    if (salesUrl !== undefined) data.salesUrl = salesUrl;
    if (isActive !== undefined) data.isActive = Boolean(isActive);

    await prisma.eventticket.update({
      where: { id: tidNum }, // id is unique
      data,
    });

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    console.error("[ADMIN PATCH ticket] error:", err);
    return NextResponse.json(
      { ok: false, error: "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  ctx: { params: Promise<{ id: string; tid: string }> }
) {
  try {
    const { tid } = await ctx.params;
    const tidNum = Number(tid);
    await prisma.eventticket.delete({ where: { id: tidNum } });
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    console.error("[ADMIN DELETE ticket] error:", err);
    return NextResponse.json(
      { ok: false, error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
