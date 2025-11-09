// src/app/api/certificates/certCRUD/[id]/sections/route.ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { Prisma, SectionType } from "@prisma/client";

type Params = { params: Promise<{ id: string }> };

type Body = {
  title: string;
  content?: string | null;
  content_json?: unknown; // accept anything; we’ll normalize to Prisma types below
  type?: SectionType | null;
};

export async function GET(_req: Request, ctx: Params) {
  const { id } = await ctx.params;
  const certId = Number(id);
  if (!Number.isFinite(certId) || certId <= 0) {
    return NextResponse.json({ ok: false, error: "Invalid certificate id" }, { status: 400 });
  }

  const detail = await prisma.certificate_details.findUnique({
    where: { cert_id: certId },
    select: {
      id: true,
      sections: {
        orderBy: { order_index: "asc" },
        select: {
          id: true,
          title: true,
          content: true,
          content_json: true,
          type: true,
          order_index: true,
        },
      },
    },
  });

  return NextResponse.json({ ok: true, data: detail?.sections ?? [] });
}

export async function POST(req: Request, ctx: Params) {
  try {
    const { id } = await ctx.params;
    const certId = Number(id);
    if (!Number.isFinite(certId) || certId <= 0) {
      return NextResponse.json({ ok: false, error: "Invalid certificate id" }, { status: 400 });
    }

    const body = (await req.json().catch(() => ({}))) as Body;

    if (!body?.title || typeof body.title !== "string") {
      return NextResponse.json({ ok: false, error: "Title is required" }, { status: 400 });
    }

    // Ensure cert exists
    const cert = await prisma.certificates.findUnique({
      where: { id: certId },
      select: { id: true },
    });
    if (!cert) {
      return NextResponse.json({ ok: false, error: "Certificate not found" }, { status: 404 });
    }

    // Ensure details container exists
    const detail = await prisma.certificate_details.upsert({
      where: { cert_id: certId },
      create: { cert_id: certId },
      update: {},
      select: { id: true },
    });

    // Determine next order_index
    const max = await prisma.certificate_detail_sections.aggregate({
      where: { detail_id: detail.id },
      _max: { order_index: true },
    });
    const nextOrder = (max._max.order_index ?? 0) + 1;

    // Normalize content_json to Prisma's nullable JSON input types
    let contentJsonInput:
      | Prisma.InputJsonValue
      | Prisma.NullableJsonNullValueInput
      | undefined;

    if (body.content_json === undefined) {
      contentJsonInput = undefined; // omit field
    } else if (body.content_json === null) {
      contentJsonInput = Prisma.DbNull; // store DB NULL
    } else if (typeof body.content_json === "string") {
      // If clients send JSON as a string, parse it
      contentJsonInput = JSON.parse(body.content_json);
    } else {
      contentJsonInput = body.content_json as Prisma.InputJsonValue;
    }

    // Create section
    const section = await prisma.certificate_detail_sections.create({
      data: {
        detail_id: detail.id,
        title: body.title,
        content: body.content ?? null,
        ...(contentJsonInput === undefined ? {} : { content_json: contentJsonInput }),
        type: body.type ?? null,
        order_index: nextOrder,
      },
      select: {
        id: true,
        title: true,
        content: true,
        content_json: true,
        type: true,
        order_index: true,
      },
    });

    return NextResponse.json({ ok: true, data: section });
  } catch (e: any) {
    console.error("POST /api/certificates/certCRUD/[id]/sections error:", e);
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  }
}
