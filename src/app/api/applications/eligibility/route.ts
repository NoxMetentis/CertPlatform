// app/api/applications/eligibility/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";

export const runtime = "nodejs";

const EXPIRING_SOON_DAYS = 60; // 2 months ~ 60 days

/**
 * GET /api/applications/eligibility?userId=123&certificateId=456
 *
 * Determines whether user can apply/renew this certificate:
 * - Block if user has an "Issued" cert with expiry > 60 days from now.
 * - Block if there is an in-progress application (APPLIED, PENDING).
 * - Allow if:
 *   - No certificate/app exists, or
 *   - Has "Expired", or
 *   - Has "Expiring Soon" (computed OR status)
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = Number(searchParams.get("userId") || 0);
    const certificateId = Number(searchParams.get("certificateId") || 0);

    if (!userId || !certificateId) {
      return NextResponse.json(
        { ok: false, error: "Missing userId or certificateId" },
        { status: 400 }
      );
    }

    // Pull all apply_certificate rows for (user, cert) we care about
    const rows = await prisma.$queryRaw<
      Array<{
        id: number;
        status: string;
        issue_date: string | null;
        expiry_date: string | null;
      }>
    >(Prisma.sql`
      SELECT id, status, issue_date, expiry_date
      FROM apply_certificate
      WHERE user_id = ${userId} AND certificate_id = ${certificateId}
      ORDER BY id DESC
    `);

    const today = new Date();
    const soon = new Date(today);
    soon.setDate(soon.getDate() + EXPIRING_SOON_DAYS);

    function parseYMD(s?: string | null): Date | null {
      if (!s) return null;
      // Expecting "YYYY-MM-DD"
      const [y, m, d] = s.split("-").map((v) => parseInt(v, 10));
      if (!y || !m || !d) return null;
      return new Date(y, (m - 1), d);
    }

    // Flags
    let hasInProgress = false; // APPLIED/PENDING
    let blockIssuedLong = false; // Issued and not expiring within 60 days
    let hasExpiredOrSoon = false; // Expired or expiring soon

    for (const r of rows) {
      const st = (r.status || "").toUpperCase().trim();
      const exp = parseYMD(r.expiry_date);
      if (st === "APPLIED" || st === "PENDING") {
        hasInProgress = true;
      }
      if (st === "ISSUED") {
        if (exp && exp.getTime() > soon.getTime()) {
          blockIssuedLong = true;
        } else {
          // If within 60 days we consider eligible (renew)
          hasExpiredOrSoon = true;
        }
      }
      if (st === "EXPIRED") {
        hasExpiredOrSoon = true;
      }
      if (st === "EXPIRING SOON") {
        hasExpiredOrSoon = true;
      }
    }

    if (hasInProgress) {
      return NextResponse.json({
        ok: true,
        eligible: false,
        reason:
          "You already have an application in progress (Applied or Pending).",
      });
    }

    if (blockIssuedLong) {
      return NextResponse.json({
        ok: true,
        eligible: false,
        reason:
          "You already hold this certificate and it's not expiring soon.",
      });
    }

    // If no rows: allowed. If expired/soon: allowed. Otherwise allowed.
    return NextResponse.json({
      ok: true,
      eligible: true,
      reason: hasExpiredOrSoon
        ? "Eligible to renew (expired or expiring soon)."
        : "Eligible to apply.",
    });
  } catch (err) {
    console.error("GET /api/applications/eligibility error:", err);
    return NextResponse.json(
      { ok: false, error: "Eligibility check failed." },
      { status: 500 }
    );
  }
}
