// app/api/admin/documents/summary/route.ts
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const PAGE_SIZES = [10, 20, 50, 100] as const;
type PageSize = (typeof PAGE_SIZES)[number];

// narrow a value to number
function isNumber(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n);
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    const q = (searchParams.get("q") || "").trim();
    const page = Math.max(
      parseInt(searchParams.get("page") || "1", 10) || 1,
      1
    );
    const reqSize = parseInt(searchParams.get("size") || "10", 10) || 10;
    const size: PageSize = (
      PAGE_SIZES.includes(reqSize as PageSize) ? reqSize : 10
    ) as PageSize;

    // --- optional user filter from search ---
    let filterUserIds: number[] | undefined = undefined;
    if (q) {
      const matchedUsers = await prisma.users.findMany({
        where: {
          OR: [
            { full_name: { contains: q } },
            { email: { contains: q } },
            { username: { contains: q } },
            { company: { contains: q } },
            { country: { contains: q } },
          ],
        },
        // Some schemas may allow nullable id in generated types; we handle that.
        select: { id: true },
      });

      const ids = matchedUsers.map((u) => u.id).filter(isNumber);
      if (ids.length === 0) {
        return NextResponse.json({
          ok: true,
          data: [],
          meta: {
            page,
            size,
            total: 0,
            pageCount: 1,
            q,
            pageSizes: PAGE_SIZES,
          },
        });
      }
      filterUserIds = ids;
    }

    const whereForGroupBy = filterUserIds
      ? { user_id: { in: filterUserIds } }
      : undefined;

    // --- total distinct users with docs ---
    const totalDistinctUsers = await prisma.user_docs.groupBy({
      by: ["user_id"],
      where: whereForGroupBy,
      _count: { id: true }, // count concrete field; avoids `_all` typing issues
    });

    const total = totalDistinctUsers.length;
    const pageCount = Math.max(Math.ceil(total / size), 1);
    const offset = (page - 1) * size;

    // --- page the groups, order by count desc then user_id desc ---
    const pageGroups = await prisma.user_docs.groupBy({
      by: ["user_id"],
      where: whereForGroupBy,
      _count: { id: true },
      orderBy: [{ _count: { id: "desc" } }, { user_id: "desc" }],
      skip: offset,
      take: size,
    });

    const userIds = pageGroups.map((g) => g.user_id).filter(isNumber);
    const users = userIds.length
      ? await prisma.users.findMany({
          where: { id: { in: userIds } },
          select: {
            id: true,
            full_name: true,
            email: true,
            username: true,
            company: true,
            country: true,
            profile: true,
            status: true,
          },
        })
      : [];

    const usersMap = new Map(users.map((u) => [u.id, u]));

    const data = pageGroups
      .map((g) => {
        const uid = isNumber(g.user_id) ? g.user_id : undefined;
        if (uid === undefined) return null;
        const u = usersMap.get(uid);
        if (!u) return null;
        return {
          id: u.id,
          full_name: u.full_name,
          email: u.email,
          username: u.username,
          company: u.company,
          country: u.country,
          profile: u.profile,
          status: u.status,
          docsCount:
            g._count && typeof g._count.id === "number" ? g._count.id : 0,
        };
      })
      .filter(Boolean);

    return NextResponse.json({
      ok: true,
      data,
      meta: { page, size, total, pageCount, q, pageSizes: PAGE_SIZES },
    });
  } catch (err) {
    console.error("GET /api/admin/documents/summary error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load summary." },
      { status: 500 }
    );
  }
}
