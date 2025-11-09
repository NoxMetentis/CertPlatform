import { sendMail, wrapHtml } from "@/lib/mailer";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

export const runtime = "nodejs";
type Params = { params: Promise<{ id: string }> };

const RejectSchema = z.object({
  viewerId: z.number().int().positive(),
  commentHtml: z.string().min(1),
  sendEmail: z.boolean().default(true),
});

export async function POST(req: NextRequest, ctx: Params) {
  try {
    const { id: idRaw } = await ctx.params;
    const id = Number(idRaw || 0);
    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json(
        { ok: false, error: "Missing id" },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = RejectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "Invalid payload",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }
    const { viewerId, commentHtml, sendEmail } = parsed.data;

    const app = await prisma.$queryRaw<
      Array<{
        id: number;
        status: string;
        u_email: string | null;
        u_full_name: string | null;
        c_name: string;
        c_type: string | null;
      }>
    >`
      SELECT
        ac.id, ac.status,
        u.email AS u_email, u.full_name AS u_full_name,
        c.name AS c_name, c.type AS c_type
      FROM apply_certificate ac
      LEFT JOIN users u ON u.id = ac.user_id
      LEFT JOIN certificates c ON c.id = ac.certificate_id
      WHERE ac.id = ${id}
      LIMIT 1
    `;

    const row = app[0];
    if (!row)
      return NextResponse.json(
        { ok: false, error: "Application not found" },
        { status: 404 }
      );

    // Allow rejecting from almost any non-final state (you can relax further if desired)
    const currentStatus = (row.status || "").toLowerCase();
    const allowed =
      currentStatus === "applied" ||
      currentStatus === "completed" ||
      currentStatus === "review" ||
      currentStatus === "hold" ||
      currentStatus === "pending documents" ||
      currentStatus === "rejected" || // allow re-reject/comment
      currentStatus === "issued"; // allow post-issue messaging
    if (!allowed) {
      return NextResponse.json(
        { ok: false, error: `Cannot reject from status "${row.status}"` },
        { status: 409 }
      );
    }

    await prisma.$executeRawUnsafe(
      `
        UPDATE apply_certificate
        SET status = 'Rejected',
            viewer_comment = ?,
            viewed_by = ?
        WHERE id = ?
      `,
      commentHtml,
      viewerId,
      id
    );

    if (sendEmail && row.u_email) {
      const certLabel = row.c_type
        ? `${row.c_name} (${row.c_type})`
        : row.c_name;
      await sendMail({
        to: row.u_email,
        subject: "Application Rejected — IPv6 Education Certification",
        html: wrapHtml(`
          <p>Dear ${row.u_full_name ?? "Applicant"},</p>
          ${commentHtml}
          <p><strong>Certificate:</strong> ${certLabel}</p>
        `),
      });
    }

    return NextResponse.json({ ok: true, data: { id, status: "Rejected" } });
  } catch (err) {
    console.error("POST /api/applications/[id]/reject error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to reject application." },
      { status: 500 }
    );
  }
}
