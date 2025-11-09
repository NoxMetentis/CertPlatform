// src/app/api/certificates/certCRUD/[id]/sections/[sectionId]/route.ts
import { prisma } from "@/lib/prisma";
import { Prisma, SectionType } from "@prisma/client";
import { NextResponse } from "next/server";

type Params = { params: Promise<{ id: string; sectionId: string }> };

function int(v: unknown) {
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
}

// PATCH: update title/type/content/content_json of a section
export async function PATCH(req: Request, ctx: Params) {
  try {
    const { id, sectionId } = await ctx.params;
    const certId = int(id);
    const secId = int(sectionId);
    if (!certId || !secId) {
      return NextResponse.json(
        { ok: false, error: "Invalid id(s)" },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => ({}) as any);
    const data: Prisma.certificate_detail_sectionsUpdateInput = {};

    if (body.title !== undefined) data.title = String(body.title);
    if (body.type !== undefined) {
      const t = body.type as SectionType | null;
      data.type = t ?? null;
    }
    if (body.content !== undefined) data.content = body.content ?? null;

    // Optional: content_json support if you want to allow it
    if (body.content_json !== undefined) {
      if (body.content_json === null) data.content_json = Prisma.DbNull;
      else if (typeof body.content_json === "string")
        data.content_json = JSON.parse(body.content_json);
      else data.content_json = body.content_json as Prisma.InputJsonValue;
    }

    // Ensure section belongs to this certificate
    const section = await prisma.certificate_detail_sections.findUnique({
      where: { id: secId },
      select: { id: true, detail: { select: { cert_id: true } } },
    });
    if (!section || section.detail.cert_id !== certId) {
      return NextResponse.json(
        { ok: false, error: "Section not found for this certificate" },
        { status: 404 }
      );
    }

    await prisma.certificate_detail_sections.update({
      where: { id: secId },
      data,
      select: { id: true },
    });

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    console.error("PATCH section error:", e);
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  }
}

// DELETE: remove a section
export async function DELETE(_req: Request, ctx: Params) {
  try {
    const { id, sectionId } = await ctx.params;
    const certId = int(id);
    const secId = int(sectionId);
    if (!certId || !secId) {
      return NextResponse.json(
        { ok: false, error: "Invalid id(s)" },
        { status: 400 }
      );
    }

    // Validate ownership
    const section = await prisma.certificate_detail_sections.findUnique({
      where: { id: secId },
      select: { id: true, detail: { select: { cert_id: true } } },
    });
    if (!section || section.detail.cert_id !== certId) {
      return NextResponse.json(
        { ok: false, error: "Section not found for this certificate" },
        { status: 404 }
      );
    }

    await prisma.certificate_detail_sections.delete({ where: { id: secId } });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    console.error("DELETE section error:", e);
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  }
}
