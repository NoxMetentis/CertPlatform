// app/api/certificates/admin/route.ts
import { prisma } from "@/lib/prisma";
import { CertificateDomain, Prisma } from "@prisma/client";
import { NextResponse } from "next/server";

/* ------------------------- Domain helpers ------------------------- */
const LABELS = ["All", "IPv6", "5G", "IOT", "OTHERS"] as const;
type DomainLabel = (typeof LABELS)[number];

const ACCEPT: Record<string, DomainLabel> = {
  All: "All",
  IPv6: "IPv6",
  "5G": "5G",
  IOT: "IOT",
  OTHERS: "OTHERS",
  IPV6: "IPv6",
  FIVE_G: "5G",
};

const LABEL_TO_ENUMKEY: Record<
  Exclude<DomainLabel, "All">,
  CertificateDomain
> = { IPv6: "IPV6", "5G": "FIVE_G", IOT: "IOT", OTHERS: "OTHERS" };

const ENUMKEY_TO_LABEL: Record<CertificateDomain, DomainLabel> = {
  IPV6: "IPv6",
  FIVE_G: "5G",
  IOT: "IOT",
  OTHERS: "OTHERS",
};

function normDomainLabel(raw: string | null): DomainLabel {
  if (!raw) return "All";
  return ACCEPT[raw] ?? "All";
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
function int(v: unknown, d = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
}

/* ------------------------------ GET (list) ------------------------------ */
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const q = (url.searchParams.get("q") || "").trim();
    const statusParam = (url.searchParams.get("status") || "all").toLowerCase();
    const domainLabel = normDomainLabel(url.searchParams.get("domain"));

    const page = Math.max(1, int(url.searchParams.get("page"), 1));
    const pageSize = Math.min(
      50,
      Math.max(1, int(url.searchParams.get("pageSize"), 10))
    );
    const showAll = url.searchParams.get("showAll") === "1";

    const where: Prisma.certificatesWhereInput = {};
    if (domainLabel !== "All") where.domain = LABEL_TO_ENUMKEY[domainLabel];
    if (statusParam === "1" || statusParam === "0")
      where.status = Number(statusParam);
    if (q) {
      where.OR = [
        { code: { contains: q } },
        { name: { contains: q } },
        { type: { contains: q } },
        { price: { contains: q } },
        { eligibility_criteria: { contains: q } },
      ];
    }

    const query = Prisma.validator<Prisma.certificatesFindManyArgs>()({
      where,
      orderBy: { id: "asc" },
      include: {
        detail: {
          include: { _count: { select: { sections: true } } },
        },
      },
      ...(showAll ? {} : { skip: (page - 1) * pageSize, take: pageSize }),
    });
    type RowWithDetail = Prisma.certificatesGetPayload<typeof query>;

    const [total, rows] = await Promise.all([
      prisma.certificates.count({ where }),
      prisma.certificates.findMany(query),
    ]);

    const data = (rows as RowWithDetail[]).map((r) => ({
      id: r.id,
      code: r.code ?? null, // ← include code
      name: r.name,
      type: r.type,
      price: r.price,
      status: r.status as 0 | 1,
      domain: ENUMKEY_TO_LABEL[r.domain],
      domainKey: r.domain,
      eligibility_criteria: r.eligibility_criteria,
      certificate_logo: r.detail?.certificate_logo ?? null,
      sectionsCount: r.detail?._count.sections ?? 0,
    }));

    const totalPages = showAll ? 1 : Math.max(1, Math.ceil(total / pageSize));
    return NextResponse.json({
      ok: true,
      data,
      meta: {
        page: showAll ? 1 : page,
        pageSize: showAll ? total : pageSize,
        total,
        totalPages,
        hasPrev: !showAll && page > 1,
        hasNext: !showAll && page < totalPages,
      },
    });
  } catch (e: any) {
    console.error("GET /api/certificates/admin error:", e);
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  }
}

/* ------------------------------ POST (create) ----------------------------- */
export async function POST(req: Request) {
  try {
    const body = await req.json();

    const codeRaw = String(body?.code ?? "")
      .trim()
      .toUpperCase();
    if (!codeRaw) {
      return NextResponse.json(
        { ok: false, error: "Code is required" },
        { status: 400 }
      );
    }

    // Check duplicate code (soft-unique since schema doesn't enforce it)
    const existing = await prisma.certificates.findFirst({
      where: { code: codeRaw },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { ok: false, error: `Code '${codeRaw}' already exists` },
        { status: 409 }
      );
    }

    const name: string = String(body?.name ?? "").trim();
    if (!name) {
      return NextResponse.json(
        { ok: false, error: "Name is required" },
        { status: 400 }
      );
    }

    const type = body?.type != null ? String(body.type) : "";
    const price = body?.price != null ? String(body.price) : "";
    const eligibility =
      body?.eligibility_criteria != null
        ? String(body.eligibility_criteria)
        : "";
    const domain = coerceDomainKey(body?.domain);
    const status = Number(body?.status) ? 1 : 0;

    const hasLogoField = Object.prototype.hasOwnProperty.call(
      body || {},
      "certificate_logo"
    );
    const certificate_logo: string | null = hasLogoField
      ? body.certificate_logo
        ? String(body.certificate_logo)
        : null
      : null;

    const cert = await prisma.certificates.create({
      data: {
        code: codeRaw, // ← persist code
        name,
        type,
        price,
        status,
        domain,
        eligibility_criteria: eligibility,
      },
      select: { id: true },
    });

    if (hasLogoField) {
      await prisma.certificate_details.upsert({
        where: { cert_id: cert.id },
        create: { cert_id: cert.id, certificate_logo },
        update: { certificate_logo },
      });
    }

    return NextResponse.json({ ok: true, id: cert.id });
  } catch (e: any) {
    console.error("POST /api/certificates/admin error:", e);
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  }
}

/* 
NOTE: You can keep the existing PATCH(body.id) handler if you still use it elsewhere.
The edit page we generated calls /api/certificates/admin/:id instead (see file below).
*/
