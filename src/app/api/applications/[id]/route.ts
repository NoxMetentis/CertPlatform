import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: Params) {
  try {
    const { id: idRaw } = await ctx.params;
    const id = Number(idRaw);
    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json(
        { ok: false, error: "Invalid id" },
        { status: 400 }
      );
    }

    const rows = await prisma.$queryRaw<
      Array<{
        id: number;
        user_id: number;
        certificate_id: number;
        institute_id: number | null;
        apply_date: string | null;
        issue_date: string | null;
        expiry_date: string | null;
        cert_serial_no: string | null;
        cert_file: string | null;
        status: string;
        viewer_comment: string | null;
        u_full_name: string | null;
        u_email: string | null;
        u_company: string | null;
        u_mobile: string | null;
        c_name: string;
        c_type: string | null;
        c_code: string | null;
        i_name: string | null;
      }>
    >(Prisma.sql`
      SELECT
        ac.*,
        u.full_name AS u_full_name, u.email AS u_email, u.company AS u_company, u.mobile AS u_mobile,
        c.name AS c_name, c.type AS c_type, c.code AS c_code,
        i.name AS i_name
      FROM apply_certificate ac
      LEFT JOIN users u ON u.id = ac.user_id
      INNER JOIN certificates c ON c.id = ac.certificate_id
      LEFT JOIN institutes i ON i.id = ac.institute_id
      WHERE ac.id = ${id}
      LIMIT 1
    `);

    const app = rows[0];
    if (!app)
      return NextResponse.json(
        { ok: false, error: "Not found" },
        { status: 404 }
      );

    const docs = await prisma.$queryRaw<
      Array<{
        id: number;
        cert_name: string | null;
        validity_date: Date | null;
        file: string | null;
      }>
    >(Prisma.sql`
      SELECT id, cert_name, validity_date, file
      FROM user_docs
      WHERE user_id = ${app.user_id}
      ORDER BY id DESC
    `);

    return NextResponse.json({
      ok: true,
      data: {
        id: app.id,
        status: app.status,
        applyDate: app.apply_date,
        issueDate: app.issue_date,
        expiryDate: app.expiry_date,
        serial: app.cert_serial_no,
        fileUrl: app.cert_file
          ? app.cert_file.startsWith("/")
            ? app.cert_file
            : `/${app.cert_file}`
          : null,
        viewerComment: app.viewer_comment,
        user: {
          id: app.user_id,
          name: app.u_full_name,
          email: app.u_email,
          company: app.u_company,
          mobile: app.u_mobile,
        },
        certificate: {
          id: app.certificate_id,
          name: app.c_name,
          type: app.c_type,
          code: app.c_code,
          institute: app.i_name,
        },
        docs: docs.map((d) => ({
          id: d.id,
          name: d.cert_name,
          validity: d.validity_date
            ? d.validity_date.toISOString().slice(0, 10)
            : null,
          file: d.file,
        })),
        templates: {
          issuedHtml: `<p>Dear ${app.u_full_name ?? "Candidate"},<br/>Congratulations!<br/>Your application for <b>${app.c_name}${
            app.c_type ? " (" + app.c_type + ")" : ""
          }</b> has been approved and published on the IPv6 Education Certification Logo Program portal.</p><p>Regards,<br/>IPv6 Education Certification Logo Program</p>`,
          rejectHtml: `<p>Dear ${app.u_full_name ?? "Candidate"},<br/>Your application was not accepted at this time. Please review the eligibility criteria and re-apply when ready.<br/><br/>Regards,<br/>IPv6 Education Certification Logo Program</p>`,
          requestDocsHtml: `<p>Dear ${
            app.u_full_name ?? "Candidate"
          },<br/>Your application is marked as <b>Pending Documents</b>. Please submit the required documents at your earliest convenience so we can proceed with certificate issuance.<br/><br/>Regards,<br/>IPv6 Education Certification Logo Program</p>`,
        },
      },
    });
  } catch (e) {
    console.error("GET /api/applications/[id] error:", e);
    return NextResponse.json(
      { ok: false, error: "Failed to load application." },
      { status: 500 }
    );
  }
}
