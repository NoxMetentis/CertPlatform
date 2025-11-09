// src/app/api/certificates/route.ts

import { mapCertType } from "@/lib/cert-level";
import { prisma } from "@/lib/prisma";
import { courseCode, courseSlug } from "@/lib/slug";
import { NextResponse } from "next/server";

const allowedLabels = ["All", "IPv6", "5G", "IOT", "OTHERS"] as const;
type DomainLabel = (typeof allowedLabels)[number];

// Accept both enum KEYS and human LABELS
const ACCEPT: Record<string, DomainLabel> = {
  All: "All",
  // labels
  IPv6: "IPv6",
  "5G": "5G",
  IOT: "IOT",
  OTHERS: "OTHERS",
  // keys (Prisma enum keys you might send)
  IPV6: "IPv6",
  FIVE_G: "5G",
};

const LABEL_TO_ENUMKEY: Record<
  Exclude<DomainLabel, "All">,
  "IPV6" | "FIVE_G" | "IOT" | "OTHERS"
> = {
  IPv6: "IPV6",
  "5G": "FIVE_G",
  IOT: "IOT",
  OTHERS: "OTHERS",
};

function normalizeDomainParam(raw: string | null): DomainLabel {
  if (!raw) return "All";
  return ACCEPT[raw] ?? "All";
}

function buildWhereByDomain(label: DomainLabel) {
  const base: any = { status: 1 };
  if (label === "All") return base;

  // Prisma expects the **enum key**, not the DB-mapped string
  const enumKey = LABEL_TO_ENUMKEY[label as Exclude<DomainLabel, "All">];
  return { ...base, domain: enumKey as any };
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);

    const domainLabel = normalizeDomainParam(url.searchParams.get("domain"));
    const page = Math.max(1, Number(url.searchParams.get("page") || 1));
    const pageSize = Math.min(
      50,
      Math.max(1, Number(url.searchParams.get("pageSize") || 6))
    );
    const skip = (page - 1) * pageSize;

    const where = buildWhereByDomain(domainLabel);

    const [total, rows] = await Promise.all([
      prisma.certificates.count({ where }),
      prisma.certificates.findMany({
        where,
        orderBy: { id: "asc" },
        skip,
        take: pageSize,
        select: {
          id: true,
          name: true,
          type: true,
          price: true,
          status: true,
          domain: true,
          detail: {
            select: {
              certificate_logo: true,
              sections: {
                where: {
                  OR: [
                    { type: "INTRO" as any },
                    { title: { contains: "Introduction" } },
                  ],
                },
                orderBy: { order_index: "asc" },
                take: 1,
                select: { content: true },
              },
            },
          },
        },
      }),
    ]);

    const counts = new Map<string, number>();

    const data = rows.map((r) => {
      const normalizedLevel = mapCertType(r.type);
      const codeOnly = courseCode(r.name, normalizedLevel);
      const seen = (counts.get(codeOnly) ?? 0) + 1;
      counts.set(codeOnly, seen);

      const intro = r.detail?.sections?.[0]?.content?.trim() || "";

      // r.domain will be the **enum key** (e.g., "IPV6"/"FIVE_G"/"IOT"/"OTHERS")
      const keyToLabel: Record<string, DomainLabel> = {
        IPV6: "IPv6",
        FIVE_G: "5G",
        IOT: "IOT",
        OTHERS: "OTHERS",
      };

      return {
        id: r.id,
        title: r.name,
        description: intro,
        status: r.status === 1 ? "Active" : "Inactive",
        level: normalizedLevel,
        domain: keyToLabel[r.domain as keyof typeof keyToLabel] ?? "OTHERS",
        logo: r.detail?.certificate_logo ?? null,
        price: r.price ?? "",
        code: codeOnly,
        slug: courseSlug(r.id, r.name, normalizedLevel, seen),
      };
    });

    const totalPages = Math.max(1, Math.ceil(total / pageSize));

    return NextResponse.json({
      ok: true,
      data,
      page,
      pageSize,
      total,
      totalPages,
      hasPrev: page > 1,
      hasNext: page < totalPages,
    });
  } catch (e: any) {
    console.error("GET /api/certificates error:", e);
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  }
}
