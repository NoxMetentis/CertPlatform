// app/api/my-history/route.ts
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const PAGE_SIZES = [10, 20, 50] as const;
type PageSize = (typeof PAGE_SIZES)[number];

function toInt(v: string | null, d = 1) {
  const n = Number(v ?? d);
  return Number.isFinite(n) && n > 0 ? n : d;
}

type SortKey = "date-desc" | "date-asc" | "amount-desc" | "amount-asc";

/** Unified entry returned to the client */
type UnifiedEntry = {
  kind: "payment" | "receipt";
  orderId: string;
  createdAt: Date;
  status: string; // payment: created|approved|captured|failed ; receipt: RECORDED
  currency: string;
  amount: number;
  applicationId: number | null; // payments only
  voucherCode: string | null; // payments only
  payer: { id: number; name: string; email: string };
  certificate: { id: number; name: string; type: string } | null;
  institute: { id: number; name: string; company: string | null } | null;
};

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    // ---- Who is calling? Prefer cookies set by /api/auth/login
    const c = req.cookies;
    const cookieActorId = Number(c.get("actor_id")?.value || 0);
    const cookieActorEmail = c.get("actor_email")?.value || null;
    const cookieActorRole = (c.get("actor_role")?.value || "").toLowerCase();

    // Optional explicit filter (admin may use it)
    const userIdParam = searchParams.get("userId");
    const requestedUserId = userIdParam ? Number(userIdParam) : 0;

    // Admin detection
    let isAdmin = cookieActorRole === "admin";
    if (!isAdmin && cookieActorEmail) {
      const adminRow = await prisma.administrator
        .findUnique({
          where: { email: cookieActorEmail.toLowerCase() },
          select: { id: true, status: true },
        })
        .catch(() => null);
      if (adminRow?.status === "ACTIVE") isAdmin = true;
    }

    // Non-admins must have a cookie id and can only see their own rows
    if (!isAdmin && !cookieActorId) {
      return NextResponse.json(
        { ok: false, error: "Not authenticated." },
        { status: 401 }
      );
    }

    // Effective user filter
    // - Admin: see all by default, or narrow to ?userId=
    // - Non-admin: force to their own id (ignore ?userId= if provided for someone else)
    const effectiveUserId = isAdmin ? requestedUserId || 0 : cookieActorId;

    const page = Math.max(toInt(searchParams.get("page"), 1), 1);
    const reqSize = toInt(searchParams.get("size"), 10);
    const size: PageSize = (
      PAGE_SIZES.includes(reqSize as PageSize) ? reqSize : 10
    ) as PageSize;

    const qRaw = (searchParams.get("q") || "").trim();
    const q = qRaw.toLowerCase();
    const statusParam = (searchParams.get("status") || "all").toLowerCase(); // created|approved|captured|failed|recorded|all
    const dateFrom = searchParams.get("dateFrom");
    const dateTo = searchParams.get("dateTo");
    const sort = (
      searchParams.get("sort") || "date-desc"
    ).toLowerCase() as SortKey;

    // Debug
    console.log("[my-history] who", {
      cookieActorId,
      cookieActorEmail,
      cookieActorRole,
      isAdmin,
      effectiveUserId: effectiveUserId || "(all)",
      rawQuery: req.url,
    });

    // ---------- Build where for payments ----------
    const payWhere: any = {};
    if (!isAdmin) payWhere.userId = effectiveUserId;
    else if (effectiveUserId) payWhere.userId = effectiveUserId;

    if (statusParam && statusParam !== "all" && statusParam !== "recorded") {
      // payments have real statuses
      payWhere.status = statusParam;
    }
    if (dateFrom || dateTo) {
      payWhere.createdAt = {};
      if (dateFrom) payWhere.createdAt.gte = new Date(dateFrom);
      if (dateTo) payWhere.createdAt.lte = new Date(dateTo);
    }

    // ---------- Build where for receipts ----------
    const recWhere: any = {};
    if (!isAdmin) recWhere.userId = effectiveUserId;
    else if (effectiveUserId) recWhere.userId = effectiveUserId;

    // "status" for receipts is fixed conceptually to "RECORDED".
    // If user explicitly filters "recorded", include only receipts on that side;
    // payments side already handled above.
    const includeReceipts = statusParam === "all" || statusParam === "recorded";
    if (dateFrom || dateTo) {
      recWhere.createdAt = {};
      if (dateFrom) recWhere.createdAt.gte = new Date(dateFrom);
      if (dateTo) recWhere.createdAt.lte = new Date(dateTo);
    }

    // We always load full sets then filter by text and merge in memory,
    // because UNION with search across labels is simpler client-side.

    // Fetch both lists in parallel
    const [payments, receipts] = await Promise.all([
      prisma.payment.findMany({
        where: payWhere,
        orderBy: { createdAt: "desc" }, // base ordering; we’ll re-sort after merge
        select: {
          orderId: true,
          status: true,
          amount: true,
          currency: true,
          createdAt: true,
          purpose: true,
          certificateId: true,
          instituteId: true,
          provider: true,
          voucherCode: true,
          applicationId: true,
          userId: true,
        },
      }),
      includeReceipts
        ? prisma.receipt.findMany({
            where: recWhere,
            orderBy: { createdAt: "desc" },
            select: {
              orderId: true,
              amount: true,
              currency: true,
              createdAt: true,
              certificateId: true,
              instituteId: true,
              paymentId: true,
              userId: true,
            },
          })
        : Promise.resolve([] as any[]),
    ]);

    // Collect label IDs for hydration (certs, institutes, users)
    const certIds = new Set<number>();
    const instIds = new Set<number>();
    const userIds = new Set<number>();

    payments.forEach((p) => {
      if (p.certificateId) certIds.add(p.certificateId);
      if (p.instituteId) instIds.add(p.instituteId);
      if (p.userId) userIds.add(p.userId);
    });
    receipts.forEach((r) => {
      if (r.certificateId) certIds.add(r.certificateId);
      if (r.instituteId) instIds.add(r.instituteId);
      if (r.userId) userIds.add(r.userId);
    });

    const [certs, insts, users] = await Promise.all([
      certIds.size
        ? prisma.certificates.findMany({
            where: { id: { in: Array.from(certIds) } },
            select: { id: true, name: true, type: true, price: true },
          })
        : Promise.resolve([]),
      instIds.size
        ? prisma.institutes.findMany({
            where: { id: { in: Array.from(instIds) } },
            select: { id: true, name: true, user_id: true },
          })
        : Promise.resolve([]),
      userIds.size
        ? prisma.users.findMany({
            where: { id: { in: Array.from(userIds) } },
            select: { id: true, full_name: true, email: true, company: true },
          })
        : Promise.resolve([]),
    ]);

    // For institute company, we need owners by user_id
    const ownerUserIds = Array.from(new Set(insts.map((i) => i.user_id)));
    const owners =
      ownerUserIds.length > 0
        ? await prisma.users.findMany({
            where: { id: { in: ownerUserIds } },
            select: { id: true, company: true },
          })
        : [];

    const certMap = new Map(certs.map((c) => [c.id, c]));
    const instMap = new Map(insts.map((i) => [i.id, i]));
    const ownerCompanyByUserId = new Map(owners.map((u) => [u.id, u.company]));
    const userMap = new Map(users.map((u) => [u.id, u]));

    // Build unified arrays
    const unifiedPayments: UnifiedEntry[] = payments.map((p) => {
      const cert = p.certificateId ? certMap.get(p.certificateId) : null;
      const inst = p.instituteId ? instMap.get(p.instituteId) : null;
      const payer = userMap.get(p.userId);

      const company = inst
        ? (ownerCompanyByUserId.get(inst.user_id) ?? null)
        : null;

      return {
        kind: "payment",
        orderId: p.orderId,
        createdAt: p.createdAt,
        status: p.status || "—",
        currency: (p.currency || "USD").toUpperCase(),
        amount: Number(p.amount || 0),
        applicationId: p.applicationId ?? null,
        voucherCode: p.voucherCode ?? null,
        payer: {
          id: p.userId,
          name: payer?.full_name || "",
          email: payer?.email || "",
        },
        certificate: cert
          ? { id: cert.id, name: cert.name, type: cert.type }
          : null,
        institute: inst ? { id: inst.id, name: inst.name, company } : null,
      };
    });

    const unifiedReceipts: UnifiedEntry[] = receipts.map((r) => {
      const cert = r.certificateId ? certMap.get(r.certificateId) : null;
      const inst = r.instituteId ? instMap.get(r.instituteId) : null;
      const payer = userMap.get(r.userId);
      const company = inst
        ? (ownerCompanyByUserId.get(inst.user_id) ?? null)
        : null;

      return {
        kind: "receipt",
        orderId: r.orderId,
        createdAt: r.createdAt,
        status: "RECORDED",
        currency: (r.currency || "USD").toUpperCase(),
        amount: Number(r.amount || 0),
        applicationId: null,
        voucherCode: null,
        payer: {
          id: r.userId,
          name: payer?.full_name || "",
          email: payer?.email || "",
        },
        certificate: cert
          ? { id: cert.id, name: cert.name, type: cert.type }
          : null,
        institute: inst ? { id: inst.id, name: inst.name, company } : null,
      };
    });

    // Merge
    let merged: UnifiedEntry[] = [...unifiedPayments, ...unifiedReceipts];

    // Text search across unified data
    if (q) {
      merged = merged.filter((e) => {
        const inOrder = e.orderId.toLowerCase().includes(q);
        const inVoucher = (e.voucherCode || "").toLowerCase().includes(q);
        const inCert =
          (e.certificate?.name?.toLowerCase().includes(q) ?? false) ||
          (e.certificate?.type?.toLowerCase().includes(q) ?? false);
        const inInst =
          (e.institute?.name?.toLowerCase().includes(q) ?? false) ||
          (e.institute?.company || "").toLowerCase().includes(q);
        const inPayer =
          e.payer.name.toLowerCase().includes(q) ||
          e.payer.email.toLowerCase().includes(q);
        return inOrder || inVoucher || inCert || inInst || inPayer;
      });
    }

    // Status filter across unified data (supports "recorded" for receipts)
    if (statusParam !== "all") {
      merged = merged.filter((e) => e.status.toLowerCase() === statusParam);
    }

    // Sorting across merged
    merged.sort((a, b) => {
      switch (sort) {
        case "date-asc":
          return a.createdAt.getTime() - b.createdAt.getTime();
        case "amount-desc":
          return b.amount - a.amount;
        case "amount-asc":
          return a.amount - b.amount;
        case "date-desc":
        default:
          return b.createdAt.getTime() - a.createdAt.getTime();
      }
    });

    // Pagination
    const total = merged.length;
    const pageCount = Math.max(Math.ceil(total / size), 1);
    const offset = (page - 1) * size;
    const data = merged.slice(offset, offset + size);

    return NextResponse.json({
      ok: true,
      data,
      meta: { page, size, total, pageCount, pageSizes: PAGE_SIZES },
    });
  } catch (err) {
    console.error("GET /api/my-history error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load history." },
      { status: 500 }
    );
  }
}
