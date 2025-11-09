import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const PAGE_SIZES = [5, 10, 20, 50] as const;
type PageSize = (typeof PAGE_SIZES)[number];

function likeWrap(s: string) {
  return `%${s}%`;
}

// BigInt → number sanitizer
function toJSONSafe<T>(v: T): T {
  const walk = (x: any): any => {
    if (typeof x === "bigint") return Number(x);
    if (Array.isArray(x)) return x.map(walk);
    if (x && typeof x === "object") {
      const out: any = {};
      for (const k of Object.keys(x)) out[k] = walk(x[k]);
      return out;
    }
    return x;
  };
  return walk(v);
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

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

    const instituteId = Number(searchParams.get("instituteId") || 0) || null;

    const where: Prisma.Sql[] = [];
    if (instituteId) where.push(Prisma.sql`ac.institute_id = ${instituteId}`);

    if (q) {
      const s = likeWrap(q);
      where.push(
        Prisma.sql`(
          c.name LIKE ${s} OR
          c.type LIKE ${s} OR
          i.name LIKE ${s} OR
          ac.cert_serial_no LIKE ${s} OR
          u.full_name LIKE ${s} OR
          u.company LIKE ${s} OR
          u.email LIKE ${s}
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

    const totalRows = await prisma.$queryRaw<{ total: number }[]>(
      Prisma.sql`
        SELECT CAST(COUNT(*) AS UNSIGNED) AS total
        FROM apply_certificate ac
        INNER JOIN certificates c ON c.id = ac.certificate_id
        LEFT JOIN institutes i ON i.id = ac.institute_id
        LEFT JOIN users u ON u.id = ac.user_id
        ${WHERE}
      `
    );
    const total = Number(totalRows?.[0]?.total || 0);
    const pageCount = Math.max(Math.ceil(total / size), 1);
    const offset = (page - 1) * size;

    const rows = await prisma.$queryRaw<
      Array<{
        id: number;
        certificate_id: number;
        certificate_name: string;
        certificate_type: string;
        institute_id: number | null;
        institute_name: string | null;
        apply_date: string | null;
        issue_date: string | null;
        expiry_date: string | null;
        cert_serial_no: string | null;
        cert_file: string | null;
        status: string;
        applicant_id: number;
        applicant_name: string | null;
        applicant_company: string | null;
        applicant_email: string | null;
        price: string | null;
        eligibility_criteria: string | null;
        voucher_code: string | null;
        left_days: number | null;
        is_expired: number;
        is_active: number;
      }>
    >(
      Prisma.sql`
        SELECT
          ac.id,
          c.id AS certificate_id,
          c.name AS certificate_name,
          c.type AS certificate_type,

          ac.institute_id,
          i.name AS institute_name,

          ac.apply_date,
          ac.issue_date,
          ac.expiry_date,

          ac.cert_serial_no,
          ac.cert_file,
          ac.status,

          u.id AS applicant_id,
          u.full_name AS applicant_name,
          u.company   AS applicant_company,
          u.email     AS applicant_email,

          c.price,
          c.eligibility_criteria,
          ac.voucher_code,

          CAST(
            CASE
              WHEN ac.expiry_date IS NULL OR TRIM(ac.expiry_date) = '' THEN NULL
              ELSE DATEDIFF(STR_TO_DATE(ac.expiry_date, '%Y-%m-%d'), CURDATE())
            END
            AS SIGNED
          ) AS left_days,

          CAST(
            CASE
              WHEN ac.expiry_date IS NOT NULL AND TRIM(ac.expiry_date) <> '' 
                   AND STR_TO_DATE(ac.expiry_date, '%Y-%m-%d') < CURDATE()
              THEN 1 ELSE 0
            END AS UNSIGNED
          ) AS is_expired,

          CAST(
            CASE
              WHEN ac.expiry_date IS NULL OR TRIM(ac.expiry_date) = '' 
                   OR STR_TO_DATE(ac.expiry_date, '%Y-%m-%d') >= CURDATE()
            THEN 1 ELSE 0
          END AS UNSIGNED) AS is_active

        FROM apply_certificate ac
        INNER JOIN certificates c ON c.id = ac.certificate_id
        LEFT JOIN institutes i ON i.id = ac.institute_id
        LEFT JOIN users u ON u.id = ac.user_id
        ${WHERE}
        ORDER BY
          CASE WHEN TRIM(COALESCE(ac.apply_date,'')) = '' THEN 1 ELSE 0 END ASC,
          STR_TO_DATE(ac.apply_date, '%Y-%m-%d') DESC,
          ac.id DESC
        LIMIT ${size} OFFSET ${offset}
      `
    );

    const data = rows.map((r) => ({
      applyId: Number(r.id),
      certificateId: Number(r.certificate_id),
      name: r.certificate_name,
      type: r.certificate_type,

      instituteId: r.institute_id === null ? null : Number(r.institute_id),
      institute: r.institute_name,

      applyDate: r.apply_date || null,
      issueDate: r.issue_date || null,
      expiryDate: r.expiry_date || null,

      serial: r.cert_serial_no || null,
      fileUrl: r.cert_file
        ? r.cert_file.startsWith("/")
          ? r.cert_file
          : `/${r.cert_file}`
        : null,
      status: r.status,

      applicant: {
        id: Number(r.applicant_id),
        name: r.applicant_name || null,
        company: r.applicant_company || null,
        email: r.applicant_email || null,
      },

      price: r.price ?? null,
      eligibility: r.eligibility_criteria ?? null,
      voucherCode: r.voucher_code ?? null,

      leftDays: r.left_days === null ? null : Number(r.left_days),
      isExpired: !!r.is_expired,
      isActive: !!r.is_active,
    }));

    const payload = toJSONSafe({
      ok: true,
      data,
      meta: { page, size, total, pageCount, q, status, pageSizes: PAGE_SIZES },
    });

    return NextResponse.json(payload);
  } catch (err) {
    console.error("GET /api/applications error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load applications." },
      { status: 500 }
    );
  }
}
