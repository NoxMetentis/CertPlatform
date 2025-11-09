// src/app/api/certificates/certCRUD/[id]/route.ts
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Params) {
  const { id } = await ctx.params;
  const certId = Number(id);
  if (!Number.isFinite(certId) || certId <= 0) {
    return NextResponse.json(
      { ok: false, error: "Invalid id" },
      { status: 400 }
    );
  }
  const cert = await prisma.certificates.findUnique({
    where: { id: certId },
    select: {
      id: true,
      name: true,
      type: true,
      price: true,
      status: true,
      domain: true,
      detail: { select: { certificate_logo: true } },
    },
  });
  if (!cert)
    return NextResponse.json(
      { ok: false, error: "Not found" },
      { status: 404 }
    );
  return NextResponse.json({ ok: true, data: cert });
}

export async function PATCH(req: Request, ctx: Params) {
  try {
    const { id } = await ctx.params;
    const certId = Number(id);
    if (!Number.isFinite(certId) || certId <= 0) {
      return NextResponse.json(
        { ok: false, error: "Invalid id" },
        { status: 400 }
      );
    }

    const body = await req.json();

    const { name, type, price, status, domain, certificate_logo } = body || {};
    const data: any = {};
    if (name !== undefined) data.name = String(name);
    if (type !== undefined) data.type = String(type);
    if (price !== undefined) data.price = String(price);
    if (status !== undefined) data.status = Number(status) ? 1 : 0;
    if (domain !== undefined) data.domain = domain; // must be one of enum keys

    // Update main row
    const updated = await prisma.certificates.update({
      where: { id: certId },
      data,
      select: { id: true },
    });

    // Update details logo if provided
    if (certificate_logo !== undefined) {
      await prisma.certificate_details.upsert({
        where: { cert_id: certId },
        create: { cert_id: certId, certificate_logo },
        update: { certificate_logo },
      });
    }

    return NextResponse.json({ ok: true, id: updated.id });
  } catch (e: any) {
    console.error("PATCH /api/certificates/certCRUD/[id]", e);
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  }
}

export async function DELETE(_req: Request, ctx: Params) {
  try {
    const { id } = await ctx.params;
    const certId = Number(id);
    if (!Number.isFinite(certId) || certId <= 0) {
      return NextResponse.json(
        { ok: false, error: "Invalid id" },
        { status: 400 }
      );
    }
    await prisma.certificates.delete({ where: { id: certId } });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    console.error("DELETE /api/certificates/certCRUD/[id]", e);
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  }
}
