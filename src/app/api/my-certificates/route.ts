// app/api/my-certificates/route.ts
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const PAGE_SIZES = [5, 10, 20, 50] as const;
type PageSize = (typeof PAGE_SIZES)[number];

function likeWrap(s: string) {
  return `%${s}%`;
}

// Small helpers to kill BigInt at the edges
const toNum = (v: unknown): number | null =>
  v === null || v === undefined ? null : Number(v);
const toStr = (v: unknown): string | null =>
  v === null || v === undefined ? null : String(v);

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    const userId = Number(searchParams.get("userId") || 0);
    if (!userId) {
      return NextResponse.json(
        { ok: false, error: "Missing userId" },
        { status: 400 }
      );
    }

    const q = (searchParams.get("q") || "").trim();
    const status = (searchParams.get("status") || "all").toLowerCase(); // all | active | expired
    const page = Math.max(
      parseInt(searchParams.get("page") || "1", 10) || 1,
      1
    );
    const reqSize = parseInt(searchParams.get("size") || "10", 10) || 10;
    const size: PageSize = (
      PAGE_SIZES.includes(reqSize as PageSize) ? reqSize : 10
    ) as PageSize;

    // WHERE fragments — filter by the logged-in user's certificates
    const where: Prisma.Sql[] = [Prisma.sql`ac.user_id = ${userId}`];

    if (q) {
      const s = likeWrap(q);
      where.push(
        Prisma.sql`(
          c.name LIKE ${s} OR
          c.type LIKE ${s} OR
          i.name LIKE ${s} OR
          ac.cert_serial_no LIKE ${s} OR
          u.full_name LIKE ${s} OR
          u.company LIKE ${s}
        )`
      );
    }

    if (status === "expired") {
      where.push(
        Prisma.sql`(
          ac.expiry_date IS NOT NULL AND TRIM(ac.expiry_date) <> '' AND
          STR_TO_DATE(ac.expiry_date, '%Y-%m-%d') < CURDATE()
        )`
      );
    } else if (status === "active") {
      where.push(
        Prisma.sql`(
          ac.expiry_date IS NULL OR TRIM(ac.expiry_date) = '' OR
          STR_TO_DATE(ac.expiry_date, '%Y-%m-%d') >= CURDATE()
        )`
      );
    }

    const WHERE = where.length
      ? Prisma.sql`WHERE ${Prisma.join(where, " AND ")}`
      : Prisma.sql``;

    // COUNT(*) commonly returns BigInt
    const totalRows = await prisma.$queryRaw<{ total: bigint }[]>(
      Prisma.sql`
        SELECT COUNT(*) AS total
        FROM apply_certificate ac
        INNER JOIN certificates c ON c.id = ac.certificate_id
        LEFT JOIN institutes i ON i.id = ac.institute_id
        LEFT JOIN users u ON u.id = ac.user_id
        ${WHERE}
      `
    );
    const total = Number(totalRows?.[0]?.total ?? 0);
    const pageCount = Math.max(Math.ceil(total / size), 1);
    const offset = (page - 1) * size;

    // Query page (some drivers can return BIGINT for ids or computed fields)
    const rows = await prisma.$queryRaw<
      Array<{
        id: unknown;
        certificate_id: unknown;
        certificate_name: unknown;
        certificate_type: unknown;
        institute_name: unknown;
        apply_date: unknown;
        issue_date: unknown;
        expiry_date: unknown;
        cert_serial_no: unknown;
        cert_file: unknown;
        status: unknown;
        applicant_name: unknown;
        applicant_company: unknown;
        applicant_email: unknown;
        price: unknown;
        eligibility_criteria: unknown;
        voucher_code: unknown;
        is_expired: unknown; // may be returned as BigInt(0/1)
        is_active: unknown; // may be returned as BigInt(0/1)
        left_days: unknown; // may be BigInt or NULL
      }>
    >(
      Prisma.sql`
        SELECT
          ac.id,
          c.id AS certificate_id,
          c.name AS certificate_name,
          c.type AS certificate_type,
          i.name AS institute_name,
          ac.apply_date,
          ac.issue_date,
          ac.expiry_date,
          ac.cert_serial_no,
          ac.cert_file,
          ac.status,

          u.full_name AS applicant_name,
          u.company   AS applicant_company,
          u.email     AS applicant_email,

          c.price,
          c.eligibility_criteria,
          ac.voucher_code,

          CASE
            WHEN ac.expiry_date IS NOT NULL AND TRIM(ac.expiry_date) <> '' 
                 AND STR_TO_DATE(ac.expiry_date, '%Y-%m-%d') < CURDATE()
            THEN 1 ELSE 0
          END AS is_expired,
          CASE
            WHEN ac.expiry_date IS NULL OR TRIM(ac.expiry_date) = '' 
                 OR STR_TO_DATE(ac.expiry_date, '%Y-%m-%d') >= CURDATE()
            THEN 1 ELSE 0
          END AS is_active,

          CASE
            WHEN ac.expiry_date IS NULL OR TRIM(ac.expiry_date) = '' THEN NULL
            ELSE DATEDIFF(STR_TO_DATE(ac.expiry_date, '%Y-%m-%d'), CURDATE())
          END AS left_days

        FROM apply_certificate ac
        INNER JOIN certificates c ON c.id = ac.certificate_id
        LEFT JOIN institutes i ON i.id = ac.institute_id
        LEFT JOIN users u ON u.id = ac.user_id
        ${WHERE}
        ORDER BY 
          CASE 
            WHEN ac.expiry_date IS NULL OR TRIM(ac.expiry_date) = '' THEN 1
            ELSE 0 
          END DESC,
          STR_TO_DATE(ac.expiry_date, '%Y-%m-%d') DESC,
          c.name ASC
        LIMIT ${size} OFFSET ${offset}
      `
    );

    // Coerce all potential BigInt/Decimal into primitives
    const data = rows.map((r) => {
      const leftDaysNum = r.left_days == null ? null : Number(r.left_days);
      const isExpiredBool = Boolean(Number(r.is_expired ?? 0));
      const isActiveBool = Boolean(Number(r.is_active ?? 0));

      const certFile = toStr(r.cert_file);
      const fileUrl =
        certFile && certFile.startsWith("/")
          ? certFile
          : certFile
            ? `/${certFile}`
            : null;

      return {
        applyId: toNum(r.id)!,
        certificateId: toNum(r.certificate_id)!,
        name: toStr(r.certificate_name),
        type: toStr(r.certificate_type),
        institute: toStr(r.institute_name),
        applyDate: toStr(r.apply_date),
        issueDate: toStr(r.issue_date),
        expiryDate: toStr(r.expiry_date),
        serial: toStr(r.cert_serial_no),
        fileUrl,
        status: toStr(r.status),

        applicant: {
          name: toStr(r.applicant_name),
          company: toStr(r.applicant_company),
          email: toStr(r.applicant_email),
        },

        price: toStr(r.price),
        eligibility: toStr(r.eligibility_criteria),
        voucherCode: toStr(r.voucher_code),

        isExpired: isExpiredBool,
        isActive: isActiveBool,
        leftDays: leftDaysNum,
      };
    });

    return NextResponse.json({
      ok: true,
      data,
      meta: { page, size, total, pageCount, q, status, pageSizes: PAGE_SIZES },
    });
  } catch (err) {
    console.error("GET /api/my-certificates error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load certificates." },
      { status: 500 }
    );
  }
}
