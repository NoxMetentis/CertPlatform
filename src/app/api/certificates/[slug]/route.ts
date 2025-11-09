// src/app/api/certificates/[slug]/route.ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { idFromSlug, courseCode } from "@/lib/slug";
import { mapCertType } from "@/lib/cert-level";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await ctx.params;
    const id = idFromSlug(slug);
    if (!Number.isFinite(id)) {
      return NextResponse.json({ ok: false, error: "Invalid course slug" }, { status: 400 });
    }

    const row = await prisma.certificates.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        type: true,
        eligibility_criteria: true,
        price: true,
        status: true,
        detail: {                                  
          select: {
            certificate_logo: true,
            sections: {
              orderBy: { order_index: "asc" },
              select: {
                id: true, title: true, content: true, content_json: true, type: true, order_index: true,
              },
            },
          },
        },
      },
    });

    if (!row) return NextResponse.json({ ok: false, error: "Course not found" }, { status: 404 });

    const level = mapCertType(row.type);
    const code = courseCode(row.name, level);

    return NextResponse.json({
      ok: true,
      data: {
        id: row.id,
        title: row.name,
        description: row.eligibility_criteria ?? "",
        price: row.price ?? "",
        type: row.type,
        eligibility_criteria: row.eligibility_criteria,
        status: row.status,
        level,
        code,
        slug,
        certificate_logo: row.detail?.certificate_logo ?? null,
        sections: row.detail?.sections ?? [],
      },
    });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  }
}
