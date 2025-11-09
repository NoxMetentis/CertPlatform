// app/api/certificates/admin/[id]/route.ts
import { prisma } from "@/lib/prisma";
import { CertificateDomain, Prisma } from "@prisma/client";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

function int(v: unknown) {
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
}

function coerceDomainKey(raw?: unknown): CertificateDomain {
  const s = String(raw ?? "")
    .trim()
    .toUpperCase();
  if (s === "5G" || s === "FIVE_G") return "FIVE_G";
  if (s === "IOT") return "IOT";
  if (s === "OTHERS") return "OTHERS";
  return "IPV6";
}

// Returns true if the body explicitly contains this key (even if null)
function has(body: any, key: string) {
  return Object.prototype.hasOwnProperty.call(body ?? {}, key);
}

/* ------------------------------ GET (single) ------------------------------ */
export async function GET(_req: Request, ctx: Params) {
  try {
    const { id } = await ctx.params;
    const cid = int(id);
    if (!cid) {
      return NextResponse.json(
        { ok: false, error: "Invalid id" },
        { status: 400 }
      );
    }

    const cert = await prisma.certificates.findUnique({
      where: { id: cid },
      include: {
        detail: {
          include: {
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
            _count: { select: { sections: true } },
          },
        },
      },
    });

    if (!cert) {
      return NextResponse.json(
        { ok: false, error: "Not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      data: {
        id: cert.id,
        code: cert.code ?? null,
        name: cert.name ?? null,
        type: cert.type ?? null,
        price: cert.price ?? null,
        status: (cert.status as 0 | 1) ?? 1,
        domain: cert.domain,
        eligibility_criteria: cert.eligibility_criteria ?? null,
        certificate_logo: cert.detail?.certificate_logo ?? null,

        // Template fields
        asset_left_logo: cert.detail?.asset_left_logo ?? null,
        asset_right_logo: cert.detail?.asset_right_logo ?? null,
        asset_sign1: cert.detail?.asset_sign1 ?? null,
        asset_sign2: cert.detail?.asset_sign2 ?? null,
        show_sign1: cert.detail?.show_sign1 ?? true,
        show_sign2: cert.detail?.show_sign2 ?? true,
        template_layout: cert.detail?.template_layout ?? null,
        template_defaults: cert.detail?.template_defaults ?? null,

        // Sections (kept; safe to ignore in UI)
        sections: cert.detail?.sections ?? [],
        sectionsCount: cert.detail?._count.sections ?? 0,
      },
    });
  } catch (e: any) {
    console.error("GET /api/certificates/admin/[id] error:", e);
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  }
}

/* ------------------------------ PATCH (update) ---------------------------- */
export async function PATCH(req: Request, ctx: Params) {
  try {
    const { id } = await ctx.params;
    const cid = int(id);
    if (!cid) {
      return NextResponse.json(
        { ok: false, error: "Invalid id" },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => ({}));

    // Require code on updates too (to keep invariant: always present)
    const codeRaw = String(body?.code ?? "")
      .trim()
      .toUpperCase();
    if (!codeRaw) {
      return NextResponse.json(
        { ok: false, error: "Code is required" },
        { status: 400 }
      );
    }

    // Duplicate check (exclude self)
    const dup = await prisma.certificates.findFirst({
      where: { code: codeRaw, NOT: { id: cid } },
      select: { id: true },
    });
    if (dup) {
      return NextResponse.json(
        { ok: false, error: `Code '${codeRaw}' already exists` },
        { status: 409 }
      );
    }

    const updateData: Prisma.certificatesUpdateInput = { code: codeRaw };

    if (has(body, "name")) updateData.name = String(body.name ?? "");
    if (has(body, "type")) updateData.type = String(body.type ?? "");
    if (has(body, "price")) updateData.price = String(body.price ?? "");
    if (has(body, "status")) updateData.status = Number(body.status) ? 1 : 0;
    if (has(body, "domain")) updateData.domain = coerceDomainKey(body.domain);
    if (has(body, "eligibility_criteria")) {
      updateData.eligibility_criteria = String(body.eligibility_criteria ?? "");
    }

    await prisma.certificates.update({
      where: { id: cid },
      data: updateData,
      select: { id: true },
    });

    // certificate_logo via details upsert (if present in body)
    if (has(body, "certificate_logo")) {
      const certificate_logo: string | null =
        body.certificate_logo != null ? String(body.certificate_logo) : null;

      await prisma.certificate_details.upsert({
        where: { cert_id: cid },
        create: { cert_id: cid, certificate_logo },
        update: { certificate_logo },
      });
    }

    // Template fields (upsert only fields explicitly present in body)
    const templateHasAny =
      has(body, "asset_left_logo") ||
      has(body, "asset_right_logo") ||
      has(body, "asset_sign1") ||
      has(body, "asset_sign2") ||
      has(body, "show_sign1") ||
      has(body, "show_sign2") ||
      has(body, "template_layout") ||
      has(body, "template_defaults");

    if (templateHasAny) {
      const patchDetails: Prisma.certificate_detailsUpsertArgs["create"] = {
        cert_id: cid,
        // Keep unset fields undefined so Prisma does not overwrite them.
        asset_left_logo: has(body, "asset_left_logo")
          ? body.asset_left_logo == null
            ? null
            : String(body.asset_left_logo)
          : undefined,
        asset_right_logo: has(body, "asset_right_logo")
          ? body.asset_right_logo == null
            ? null
            : String(body.asset_right_logo)
          : undefined,
        asset_sign1: has(body, "asset_sign1")
          ? body.asset_sign1 == null
            ? null
            : String(body.asset_sign1)
          : undefined,
        asset_sign2: has(body, "asset_sign2")
          ? body.asset_sign2 == null
            ? null
            : String(body.asset_sign2)
          : undefined,
        show_sign1: has(body, "show_sign1")
          ? Boolean(body.show_sign1)
          : undefined,
        show_sign2: has(body, "show_sign2")
          ? Boolean(body.show_sign2)
          : undefined,
        template_layout: has(body, "template_layout")
          ? (body.template_layout ?? null)
          : undefined,
        template_defaults: has(body, "template_defaults")
          ? (body.template_defaults ?? null)
          : undefined,
      };

      await prisma.certificate_details.upsert({
        where: { cert_id: cid },
        create: patchDetails,
        update: patchDetails,
      });
    }

    return NextResponse.json({ ok: true, id: cid });
  } catch (e: any) {
    console.error("PATCH /api/certificates/admin/[id] error:", e);
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  }
}
