// app/api/atp-rights/list/route.ts
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

/* ----------------------------- Paging helpers ----------------------------- */
const PAGE_SIZES = [5, 10, 20, 50] as const;
type PageSize = (typeof PAGE_SIZES)[number];

function toPageSize(n: number | string | null | undefined): PageSize {
  const v = Number(n ?? 10);
  return (PAGE_SIZES as readonly number[]).includes(v) ? (v as PageSize) : 10;
}
function toPage(n: number | string | null | undefined) {
  const v = Number(n ?? 1);
  return Number.isFinite(v) && v > 0 ? v : 1;
}
function likeWrap(s: string) {
  return `%${s}%`;
}

/* ----------------------------- Sort helpers ------------------------------ */
const SORT_FIELDS = new Set([
  "certificate",
  "type",
  "institute",
  "contact",
  "status",
  "appliedAt",
  "reviewedAt",
] as const);
type SortField =
  | "certificate"
  | "type"
  | "institute"
  | "contact"
  | "status"
  | "appliedAt"
  | "reviewedAt";
type SortOrder = "asc" | "desc";

// ✅ Default to latest applications first
function toSortField(s: string | null): SortField {
  const v = (s || "").trim() as SortField;
  return SORT_FIELDS.has(v) ? v : "appliedAt";
}
function toSortOrder(s: string | null): SortOrder {
  const v = (s || "").toLowerCase();
  return v === "asc" ? "asc" : "desc"; // default desc
}

function orderSql(field: SortField, order: SortOrder) {
  const dir = order.toUpperCase() as "ASC" | "DESC";
  // Good tiebreakers so pagination stays stable
  const tie = Prisma.sql`, i.name ASC, c.name ASC, ci.id DESC`;

  switch (field) {
    case "certificate":
      return Prisma.sql`c.name ${Prisma.raw(dir)}${tie}`;
    case "type":
      return Prisma.sql`c.type ${Prisma.raw(dir)}${tie}`;
    case "contact":
      return Prisma.sql`u.full_name ${Prisma.raw(dir)}${tie}`;
    case "status":
      return Prisma.sql`ci.status ${Prisma.raw(dir)}${tie}`;
    case "reviewedAt":
      return Prisma.sql`ci.reviewed_at ${Prisma.raw(dir)}, ci.applied_at ${Prisma.raw(
        dir
      )}${tie}`;
    case "appliedAt":
      // ✅ Latest applications first by default (applied_at desc, then reviewed_at, then id)
      return Prisma.sql`ci.applied_at ${Prisma.raw(
        dir
      )}, ci.reviewed_at ${Prisma.raw(dir)}, ci.id ${Prisma.raw(dir)}`;
    case "institute":
    default:
      return Prisma.sql`i.name ${Prisma.raw(dir)}${tie}`;
  }
}

/**
 * GET /api/atp-rights/list
 * Query:
 * - q?: string             (search: cert name/type, institute, contact)
 * - page?: number
 * - size?: 5|10|20|50
 * - instituteId?: number   (required for ATP; optional for Admin => all)
 * - status?: "enabled" | "disabled" | "all" (default "all")
 * - type?: "gold" | "silver" | "trainer" | "platinum" | "others" | "all"
 * - sortBy?: SortField     (default "appliedAt")
 * - order?: "asc" | "desc" (default "desc")
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    const q = (searchParams.get("q") || "").trim();
    const page = toPage(searchParams.get("page"));
    const size: PageSize = toPageSize(searchParams.get("size"));
    const instituteId = Number(searchParams.get("instituteId") || 0);

    const statusParam = (searchParams.get("status") || "all").toLowerCase();
    const typeParam = (searchParams.get("type") || "all").toLowerCase();

    const sortBy = toSortField(searchParams.get("sortBy"));
    const order = toSortOrder(searchParams.get("order"));

    // WHERE
    const where: Prisma.Sql[] = [];
    if (instituteId) {
      where.push(Prisma.sql`ci.institute_id = ${instituteId}`);
    }
    if (q) {
      const s = likeWrap(q);
      where.push(
        Prisma.sql`(
          c.name LIKE ${s} OR
          c.type LIKE ${s} OR
          i.name LIKE ${s} OR
          u.full_name LIKE ${s}
        )`
      );
    }
    if (statusParam === "enabled") where.push(Prisma.sql`ci.status = 1`);
    else if (statusParam === "disabled") where.push(Prisma.sql`ci.status = 0`);

    if (typeParam !== "all") {
      const needle = `%${typeParam}%`;
      where.push(Prisma.sql`LOWER(c.type) LIKE ${needle}`);
    }

    const WHERE =
      where.length > 0
        ? Prisma.sql`WHERE ${Prisma.join(where, " AND ")}`
        : Prisma.sql``;

    // Count
    const totalRows = await prisma.$queryRaw<{ total: bigint }[]>(
      Prisma.sql`
        SELECT COUNT(*) AS total
        FROM certificates_institutes ci
        INNER JOIN certificates c ON c.id = ci.certificate_id
        INNER JOIN institutes  i ON i.id = ci.institute_id
        LEFT  JOIN users       u ON u.id = i.user_id
        ${WHERE}
      `
    );
    const total = Number(totalRows?.[0]?.total || 0);
    const pageCount = Math.max(Math.ceil(total / size), 1);
    const offset = (page - 1) * size;

    // Rows
    const orderBy = orderSql(sortBy, order);
    const rows = await prisma.$queryRaw<
      Array<{
        id: number;
        certificate_id: number;
        certificate_name: string;
        certificate_type: string | null;
        institute_id: number;
        institute_name: string;
        contact_name: string | null;
        status: number;
        applied_at: Date | null;
        reviewed_at: Date | null;
      }>
    >(
      Prisma.sql`
        SELECT
          ci.id,
          c.id   AS certificate_id,
          c.name AS certificate_name,
          c.type AS certificate_type,
          i.id   AS institute_id,
          i.name AS institute_name,
          u.full_name AS contact_name,
          ci.status,
          ci.applied_at,
          ci.reviewed_at
        FROM certificates_institutes ci
        INNER JOIN certificates c ON c.id = ci.certificate_id
        INNER JOIN institutes  i ON i.id = ci.institute_id
        LEFT  JOIN users       u ON u.id = i.user_id
        ${WHERE}
        ORDER BY ${orderBy}
        LIMIT ${size} OFFSET ${offset}
      `
    );

    const data = rows.map((r) => ({
      id: r.id,
      certificateId: r.certificate_id,
      certificateName: r.certificate_name,
      certificateType: r.certificate_type,
      instituteId: r.institute_id,
      instituteName: r.institute_name,
      contactName: r.contact_name,
      statusInt: r.status,
      statusLabel: r.status === 1 ? "ENABLE" : "DISABLE",
      appliedAt: r.applied_at ? new Date(r.applied_at).toISOString() : null,
      reviewedAt: r.reviewed_at ? new Date(r.reviewed_at).toISOString() : null,
    }));

    return NextResponse.json({
      ok: true,
      data,
      meta: {
        page,
        size,
        total,
        pageCount,
        q,
        pageSizes: PAGE_SIZES,
        sortBy,
        order,
        filters: { status: statusParam, type: typeParam },
      },
    });
  } catch (err) {
    console.error("GET /api/atp-rights/list error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load issuance rights." },
      { status: 500 }
    );
  }
}
