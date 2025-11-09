// app/api/certified-engineers/route.ts
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

const PAGE_SIZES = [10, 20, 50, 100] as const;
type PageSize = (typeof PAGE_SIZES)[number];

const DOMAIN_LABELS = ["All", "IPv6", "5G", "IOT", "OTHERS"] as const;
type DomainLabel = (typeof DOMAIN_LABELS)[number];

function normalizeDomain(raw: string | null): DomainLabel {
  if (!raw) return "All";
  const s = raw.trim();
  return (DOMAIN_LABELS as readonly string[]).includes(s)
    ? (s as DomainLabel)
    : "All";
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    const qRaw = (searchParams.get("q") || "").trim();
    const q = qRaw; // trimmed
    const domainLabel = normalizeDomain(searchParams.get("domain"));
    const certId = Number(searchParams.get("certificateId") || "");
    const certNameRaw = (searchParams.get("certificateName") || "").trim();
    const sort = (searchParams.get("sort") || "name-asc").trim();
    const page = Math.max(
      parseInt(searchParams.get("page") || "1", 10) || 1,
      1
    );

    const reqSize = parseInt(searchParams.get("size") || "10", 10) || 10;
    const size: PageSize = (
      PAGE_SIZES.includes(reqSize as PageSize) ? reqSize : 10
    ) as PageSize;

    // Base constraints (universe)
    const BASE: Prisma.Sql[] = [
      Prisma.sql`ac.status IN ('Issued', 'Expired')`,
      Prisma.sql`ac.expiry_date IS NOT NULL`,
    ];

    // Filters used to SELECT USERS for this page
    const USER_FILTER: Prisma.Sql[] = [...BASE];

    // Domain filter (for selecting users)
    if (domainLabel !== "All") {
      USER_FILTER.push(Prisma.sql`c.domain = ${domainLabel}`);
    }

    // Certificate filter (for selecting users)
    if (!Number.isNaN(certId) && certId > 0) {
      USER_FILTER.push(Prisma.sql`c.id = ${certId}`);
    } else if (certNameRaw) {
      USER_FILTER.push(Prisma.sql`c.name = ${certNameRaw}`);
    }

    // Search (for selecting users) — includes serial number ignoring spaces
    if (q) {
      const like = `%${q}%`;
      const likeNoSpace = `%${q.replace(/\s+/g, "")}%`;
      USER_FILTER.push(
        Prisma.sql`(
          u.full_name LIKE ${like} OR
          u.country LIKE ${like} OR
          c.name LIKE ${like} OR
          c.type LIKE ${like} OR
          i.name LIKE ${like} OR
          REPLACE(TRIM(ac.cert_serial_no), ' ', '') LIKE ${likeNoSpace}
        )`
      );
    }

    const WHERE_USERS: Prisma.Sql =
      USER_FILTER.length > 0
        ? Prisma.sql`WHERE ${Prisma.join(USER_FILTER, " AND ")}`
        : Prisma.sql``;

    const orderExpr: Prisma.Sql =
      sort === "name-desc"
        ? Prisma.sql`ORDER BY u.full_name DESC`
        : sort === "certs-asc"
          ? Prisma.sql`ORDER BY cert_count ASC, u.full_name ASC`
          : sort === "certs-desc"
            ? Prisma.sql`ORDER BY cert_count DESC, u.full_name ASC`
            : Prisma.sql`ORDER BY u.full_name ASC`;

    // Count distinct users
    const totalUsersRows = await prisma.$queryRaw<{ total: bigint }[]>(
      Prisma.sql`
        SELECT COUNT(*) AS total FROM (
          SELECT u.id
          FROM apply_certificate ac
          INNER JOIN users u ON u.id = ac.user_id
          INNER JOIN certificates c ON c.id = ac.certificate_id
          LEFT JOIN institutes i ON i.id = ac.institute_id
          ${WHERE_USERS}
          GROUP BY u.id
        ) AS uu
      `
    );
    const totalUsers = Number(totalUsersRows?.[0]?.total || 0);
    const pageCount = Math.max(Math.ceil(totalUsers / size), 1);
    const offset = (page - 1) * size;

    // Page the user IDs
    const pagedUsers = await prisma.$queryRaw<
      { user_id: number; cert_count: number }[]
    >(
      Prisma.sql`
        SELECT u.id AS user_id, COUNT(*) AS cert_count
        FROM apply_certificate ac
        INNER JOIN users u ON u.id = ac.user_id
        INNER JOIN certificates c ON c.id = ac.certificate_id
        LEFT JOIN institutes i ON i.id = ac.institute_id
        ${WHERE_USERS}
        GROUP BY u.id
        ${orderExpr}
        LIMIT ${size} OFFSET ${offset}
      `
    );

    // Early return
    if (pagedUsers.length === 0) {
      const domainRows = await prisma.$queryRaw<{ domain: string }[]>(
        Prisma.sql`SELECT DISTINCT c.domain AS domain FROM certificates c WHERE c.status = 1 ORDER BY c.domain ASC`
      );
      const certRowsAll = await prisma.$queryRaw<
        { id: number; name: string; type: string; domain: string }[]
      >(
        Prisma.sql`SELECT c.id, c.name, c.type, c.domain FROM certificates c WHERE c.status = 1 ORDER BY c.domain ASC, c.name ASC`
      );

      const domainOptions = Array.from(
        new Set(["All", ...domainRows.map((r) => r.domain || "OTHERS")])
      );
      const certOptionsByDomain: Record<
        string,
        Array<{ id: number; name: string; type: string }>
      > = {};
      for (const d of domainOptions) certOptionsByDomain[d] = [];
      for (const r of certRowsAll) {
        const d = r.domain || "OTHERS";
        certOptionsByDomain[d] ??= [];
        certOptionsByDomain[d].push({ id: r.id, name: r.name, type: r.type });
      }

      return NextResponse.json({
        data: [],
        meta: {
          page,
          size,
          totalUsers,
          pageCount,
          sort,
          q,
          domain: domainLabel,
          certificateId: Number.isFinite(certId) ? certId : null,
          certificateName: certNameRaw || null,
          domainOptions,
          certOptionsByDomain,
          pageSizes: PAGE_SIZES,
        },
      });
    }

    const userIds = pagedUsers.map((r) => r.user_id);
    const userIdsSql = Prisma.join(userIds.map((id) => Prisma.sql`${id}`));

    // Fetch users
    const usersRows = await prisma.$queryRaw<
      { id: number; full_name: string; email: string; country: string }[]
    >(
      Prisma.sql`SELECT u.id, u.full_name, u.email, u.country FROM users u WHERE u.id IN (${userIdsSql})`
    );
    const usersById = new Map(usersRows.map((u) => [u.id, u]));

    // Compute what counts as a "match" for ordering inside cards
    const matchWhere: Prisma.Sql =
      !Number.isNaN(certId) && certId > 0
        ? Prisma.sql`(c.id = ${certId})`
        : certNameRaw
          ? Prisma.sql`(c.name = ${certNameRaw})`
          : domainLabel !== "All"
            ? Prisma.sql`(c.domain = ${domainLabel})`
            : Prisma.sql`(1 = 0)`; // no special match

    // IMPORTANT: Fetch **all** certs for selected users, using only BASE + user filter (no domain/cert filter here)
    const WHERE_CERTS: Prisma.Sql = Prisma.sql`
      WHERE ${Prisma.join(BASE, " AND ")} AND u.id IN (${userIdsSql})
    `;

    const certRows = await prisma.$queryRaw<
      {
        apply_id: number;
        user_id: number;
        certificate_id: number;
        certificate_name: string;
        certificate_type: string;
        certificate_domain: string | null;
        expiry_date: string | null;
        cert_serial_no: string | null;
        is_expired: number;
        match_priority: number;
      }[]
    >(
      Prisma.sql`
        SELECT
          ac.id AS apply_id,
          u.id  AS user_id,
          c.id  AS certificate_id,
          c.name AS certificate_name,
          c.type AS certificate_type,
          c.domain AS certificate_domain,
          ac.expiry_date AS expiry_date,
          ac.cert_serial_no AS cert_serial_no,
          CASE WHEN STR_TO_DATE(ac.expiry_date, '%Y-%m-%d') < CURDATE() THEN 1 ELSE 0 END AS is_expired,
          CASE WHEN ${matchWhere} THEN 0 ELSE 1 END AS match_priority
        FROM apply_certificate ac
        INNER JOIN users u ON u.id = ac.user_id
        INNER JOIN certificates c ON c.id = ac.certificate_id
        ${WHERE_CERTS}
        ORDER BY u.full_name ASC, match_priority ASC, c.name ASC
      `
    );

    // Group/shape
    const byUser = new Map<
      number,
      {
        userId: number;
        fullName: string;
        email: string;
        country: string;
        certCount: number;
        activeCount: number;
        expiredCount: number;
        certificates: Array<{
          applyId: number;
          certificateId: number;
          certificateName: string;
          certificateType: string;
          certificateDomain: string | null;
          expiryDate: string;
          certSerialNo: string | null;
          isExpired: boolean;
          isMatch: boolean;
        }>;
      }
    >();

    for (const { user_id, cert_count } of pagedUsers) {
      const u = usersById.get(user_id);
      if (!u) continue;
      byUser.set(user_id, {
        userId: user_id,
        fullName: u.full_name,
        email: u.email,
        country: u.country,
        certCount: Number(cert_count) || 0,
        activeCount: 0,
        expiredCount: 0,
        certificates: [],
      });
    }

    for (const r of certRows) {
      if (!r.expiry_date) continue;
      const u = byUser.get(r.user_id);
      if (!u) continue;

      const cert = {
        applyId: r.apply_id,
        certificateId: r.certificate_id,
        certificateName: r.certificate_name,
        certificateType: r.certificate_type,
        certificateDomain: r.certificate_domain,
        expiryDate: r.expiry_date,
        certSerialNo: r.cert_serial_no ?? null,
        isExpired: !!r.is_expired,
        isMatch: r.match_priority === 0,
      };
      u.certificates.push(cert);

      if (cert.isExpired) u.expiredCount++;
      else u.activeCount++;
    }

    // Build dropdown sources (with levels)
    const domainRows = await prisma.$queryRaw<{ domain: string }[]>(
      Prisma.sql`SELECT DISTINCT c.domain AS domain FROM certificates c WHERE c.status = 1 ORDER BY c.domain ASC`
    );
    const certRowsAll = await prisma.$queryRaw<
      { id: number; name: string; type: string; domain: string }[]
    >(
      Prisma.sql`SELECT c.id, c.name, c.type, c.domain FROM certificates c WHERE c.status = 1 ORDER BY c.domain ASC, c.name ASC`
    );

    const domainOptions = Array.from(
      new Set(["All", ...domainRows.map((r) => r.domain || "OTHERS")])
    );
    const certOptionsByDomain: Record<
      string,
      Array<{ id: number; name: string; type: string }>
    > = {};
    for (const d of domainOptions) certOptionsByDomain[d] = [];
    for (const r of certRowsAll) {
      const d = r.domain || "OTHERS";
      certOptionsByDomain[d] ??= [];
      certOptionsByDomain[d].push({ id: r.id, name: r.name, type: r.type });
    }

    return NextResponse.json({
      data: Array.from(byUser.values()),
      meta: {
        page,
        size,
        totalUsers,
        pageCount,
        sort,
        q,
        domain: domainLabel,
        certificateId: !Number.isNaN(certId) && certId > 0 ? certId : null,
        certificateName: certNameRaw || null,
        domainOptions,
        certOptionsByDomain,
        pageSizes: PAGE_SIZES,
      },
    });
  } catch (err) {
    console.error("GET /api/certified-engineers error:", err);
    return NextResponse.json(
      { error: "Failed to load certified engineers." },
      { status: 500 }
    );
  }
}
