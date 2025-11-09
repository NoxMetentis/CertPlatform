// src/app/api/certificates/certCRUD/[id]/sections/reorder/route.ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ id: string }> };
type Body = { moveToTopId: number };

export async function PATCH(req: Request, ctx: Params) {
  try {
    const { id } = await ctx.params;
    const certId = Number(id);
    if (!Number.isFinite(certId) || certId <= 0) {
      return NextResponse.json({ ok: false, error: "Invalid certificate id" }, { status: 400 });
    }

    const { moveToTopId } = (await req.json().catch(() => ({}))) as Body;
    if (!Number.isFinite(moveToTopId)) {
      return NextResponse.json({ ok: false, error: "moveToTopId is required" }, { status: 400 });
    }

    // Ensure details container exists and get its id
    const detail = await prisma.certificate_details.findUnique({
      where: { cert_id: certId },
      select: { id: true },
    });
    if (!detail) {
      return NextResponse.json({ ok: false, error: "No details for this certificate" }, { status: 404 });
    }

    // Fetch all sections
    const sections = await prisma.certificate_detail_sections.findMany({
      where: { detail_id: detail.id },
      orderBy: { order_index: "asc" },
      select: { id: true },
    });

    if (!sections.some(s => s.id === moveToTopId)) {
      return NextResponse.json({ ok: false, error: "Section not found for this certificate" }, { status: 404 });
    }

    // Build new order: moved first, then the rest
    const reordered = [
      { id: moveToTopId },
      ...sections.filter(s => s.id !== moveToTopId),
    ];

    // To avoid unique collisions on (detail_id, order_index), bump everything by +1000 first
    await prisma.$transaction([
      prisma.certificate_detail_sections.updateMany({
        where: { detail_id: detail.id },
        data: { order_index: { increment: 1000 } },
      }),
      ...reordered.map((s, idx) =>
        prisma.certificate_detail_sections.update({
          where: { id: s.id },
          data: { order_index: idx + 1 },
        })
      ),
    ]);

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    console.error("PATCH /api/certificates/certCRUD/[id]/sections/reorder error:", e);
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  }
}
