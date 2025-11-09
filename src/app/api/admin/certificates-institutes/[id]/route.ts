// app/api/admin/certificates-institutes/[id]/route.ts
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // TODO: enforce admin auth
    const id = Number(params.id || 0);
    if (!id) {
      return NextResponse.json(
        { ok: false, error: "Missing id" },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const status =
      typeof body?.status === "number" ? (body.status as number) : undefined; // 0/1/2
    const notes =
      typeof body?.reviewNotes === "string"
        ? (body.reviewNotes as string)
        : undefined;
    const reviewerUserId = Number(body?.reviewedByUserId || 0) || null;

    if (typeof status === "undefined" && typeof notes === "undefined") {
      return NextResponse.json(
        { ok: false, error: "No changes" },
        { status: 400 }
      );
    }

    const data: any = {};
    if (typeof status !== "undefined") data.status = status;
    if (typeof notes !== "undefined") data.review_notes = notes ?? null;
    if (status === 1 || status === 2 || typeof notes !== "undefined") {
      data.reviewed_at = new Date();
      if (reviewerUserId) data.reviewed_by_user_id = reviewerUserId;
    }

    const updated = await prisma.certificates_institutes.update({
      where: { id },
      data,
      select: {
        id: true,
        certificate_id: true,
        institute_id: true,
        status: true,
        reviewed_at: true,
        review_notes: true,
      },
    });

    return NextResponse.json({ ok: true, data: updated });
  } catch (err) {
    console.error("PATCH /api/admin/certificates-institutes/:id error:", err);
    return NextResponse.json(
      { ok: false, error: "Update failed." },
      { status: 500 }
    );
  }
}
