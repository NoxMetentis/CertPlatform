// src/app/api/certificates/certCRUD/[id]/details/route.ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ id: string }> };
type Body = { certificate_logo?: string | null };

// sanity check
export async function GET(_req: Request, ctx: Params) {
  const { id } = await ctx.params;
  return NextResponse.json({ ok: true, ping: "alive", id });
}

export async function POST(req: Request, ctx: Params) {
  try {
    const { id } = await ctx.params;
    const certId = Number(id);
    if (!Number.isFinite(certId) || certId <= 0) {
      return NextResponse.json({ ok: false, error: "Invalid certificate id" }, { status: 400 });
    }

    const body = (await req.json().catch(() => ({}))) as Body;

    const cert = await prisma.certificates.findUnique({
      where: { id: certId },
      select: { id: true },
    });
    if (!cert) {
      return NextResponse.json({ ok: false, error: "Certificate not found" }, { status: 404 });
    }

    const detail = await prisma.certificate_details.upsert({
      where: { cert_id: certId },
      create: { cert_id: certId, certificate_logo: body.certificate_logo ?? null },
      update: body.certificate_logo !== undefined ? { certificate_logo: body.certificate_logo } : {},
      select: { id: true, cert_id: true, certificate_logo: true },
    });

    return NextResponse.json({ ok: true, data: detail });
  } catch (e: any) {
    console.error("POST /api/certificates/certCRUD/[id]/details error:", e);
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  }
}
