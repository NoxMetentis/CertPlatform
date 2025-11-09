// app/api/applications/[id]/issue/route.ts
import { buildSerial } from "@/lib/cert-codes";
import { sendMail } from "@/lib/mailer";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
type Params = { params: Promise<{ id: string }> };

type Body = {
  serial?: string | null;
  issueDate: string; // YYYY-MM-DD
  expiryDate: string; // YYYY-MM-DD
  fileUrl?: string | null;
  email?: { to: string | null; subject?: string; html: string } | null;
  mode?: "ISSUE" | "ATTACH_FILE"; // NEW
};

export async function POST(req: Request, ctx: Params) {
  try {
    const { id: idRaw } = await ctx.params;
    const appId = Number(idRaw);
    if (!Number.isFinite(appId) || appId <= 0) {
      return NextResponse.json(
        { ok: false, error: "Invalid id" },
        { status: 400 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as Body;
    const issueDate = String(body.issueDate || "").trim();
    const expiryDate = String(body.expiryDate || "").trim();
    const providedSerial = (body.serial || "").trim() || null;
    const fileUrl = (body.fileUrl || "").trim() || null;
    const mode = body.mode || "ISSUE";

    if (!issueDate || !expiryDate) {
      return NextResponse.json(
        { ok: false, error: "issueDate and expiryDate are required" },
        { status: 400 }
      );
    }

    const app = await prisma.apply_certificate.findUnique({
      where: { id: appId },
      select: {
        id: true,
        user_id: true,
        certificate_id: true,
        status: true,
        cert_serial_no: true,
      },
    });
    if (!app)
      return NextResponse.json(
        { ok: false, error: "Not found" },
        { status: 404 }
      );

    // ATTACH_FILE mode: ONLY update cert_file (and optionally email)
    if (mode === "ATTACH_FILE") {
      // do not regenerate serials or issued rows
      if (fileUrl) {
        await prisma.apply_certificate.update({
          where: { id: appId },
          data: { cert_file: fileUrl },
        });
      }
      if (body.email?.to && body.email.html) {
        try {
          await sendMail({
            to: body.email.to,
            subject: body.email.subject || "Your certificate has been issued",
            html: body.email.html,
          });
        } catch {
          return NextResponse.json({
            ok: true,
            serial: app.cert_serial_no ?? providedSerial ?? null,
            warning: "File attached, email failed.",
          });
        }
      }
      return NextResponse.json({
        ok: true,
        serial: app.cert_serial_no ?? providedSerial ?? null,
      });
    }

    // ISSUE mode: ensure serial exists and set dates/status; idempotent
    const cert = await prisma.certificates.findUnique({
      where: { id: app.certificate_id },
      select: { id: true, code: true },
    });
    if (!cert?.code) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Certificate code is missing. Set it on the certificate first.",
        },
        { status: 400 }
      );
    }

    let serial = providedSerial || app.cert_serial_no || null;

    // If we don't yet have a serial, create an issued row to get the running ID and build it
    if (!serial) {
      const createdIssued = await prisma.issued_certificates.create({
        data: {
          user_id: app.user_id,
          cert_code: cert.code,
          year: issueDate.slice(0, 4),
        },
        select: { cert_id: true },
      });
      serial = buildSerial(
        cert.code,
        createdIssued.cert_id,
        new Date(issueDate)
      );
    }

    // Update main application record (do not overwrite file in ISSUE mode unless provided)
    await prisma.apply_certificate.update({
      where: { id: appId },
      data: {
        status: "ISSUED",
        issue_date: issueDate,
        expiry_date: expiryDate,
        cert_serial_no: serial,
        ...(fileUrl ? { cert_file: fileUrl } : {}),
      },
    });

    if (body.email?.to && body.email.html) {
      try {
        await sendMail({
          to: body.email.to,
          subject: body.email.subject || "Your certificate has been issued",
          html: body.email.html,
        });
      } catch {
        return NextResponse.json({
          ok: true,
          serial,
          warning: "Issued but email failed to send.",
        });
      }
    }

    return NextResponse.json({ ok: true, serial });
  } catch (e: any) {
    console.error("POST /api/applications/[id]/issue error:", e);
    return NextResponse.json(
      { ok: false, error: e?.message || "Issue failed" },
      { status: 500 }
    );
  }
}
