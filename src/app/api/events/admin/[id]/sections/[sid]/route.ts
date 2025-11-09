import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string; sid: string }> }
) {
  try {
    const { sid } = await ctx.params;
    const sidNum = Number(sid);

    const body = await req.json();
    const { title, body: secBody = undefined } = body || {}; // ⬅ removed type

    const data: any = {};
    if (title !== undefined) data.title = title;
    if (secBody !== undefined) data.body = secBody;

    await prisma.eventmiscsection.update({
      where: { id: sidNum },
      data,
    });

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    console.error("[ADMIN PATCH section] error:", err);
    return NextResponse.json(
      { ok: false, error: "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  ctx: { params: Promise<{ id: string; sid: string }> }
) {
  try {
    const { sid } = await ctx.params;
    await prisma.eventmiscsection.delete({ where: { id: Number(sid) } });
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    console.error("[ADMIN DELETE section] error:", err);
    return NextResponse.json(
      { ok: false, error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
