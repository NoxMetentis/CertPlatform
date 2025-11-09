// app/api/dashboard/summary/route.ts
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

type Role = "admin" | "atp" | "engineer" | "user";

function jsonErr(message: string, status = 400) {
  return NextResponse.json({ ok: false, error: message }, { status });
}
function parseYmd(s?: string | null) {
  if (!s) return null;
  // expected "YYYY-MM-DD"
  const d = new Date(s + "T00:00:00Z");
  return isNaN(d.getTime()) ? null : d;
}
function withinNextDays(d: Date, days: number) {
  const now = Date.now();
  const t = d.getTime();
  return t >= now && t <= now + days * 86400000;
}

async function resolveActor(
  req: NextRequest
): Promise<{ role: Role; id: number } | null> {
  const flag = req.cookies.get("auth_user")?.value;
  const id = Number(req.cookies.get("actor_id")?.value || 0);
  if (flag !== "1" || !id) return null;

  const cookieRole = req.cookies.get("actor_role")?.value as Role | undefined;
  if (cookieRole) return { role: cookieRole, id };

  // Fallback to DB
  const admin = await prisma.administrator.findUnique({
    where: { id },
    select: { id: true, status: true },
  });
  if (admin && String(admin.status) === "1") return { role: "admin", id };

  const u = await prisma.users.findUnique({
    where: { id },
    select: { id: true, user_type: true },
  });
  if (!u) return null;
  return { role: u.user_type === 2 ? "atp" : "engineer", id };
}

export async function GET(req: NextRequest) {
  try {
    const actor = await resolveActor(req);
    if (!actor) return jsonErr("Unauthorized", 401);

    /* =============================== ADMIN =============================== */
    if (actor.role === "admin") {
      const [totalUsers, partners] = await Promise.all([
        prisma.users.count(),
        prisma.institutes.count(),
      ]);

      // Recent certificate applications (generic, newest first)
      const recent = await prisma.apply_certificate.findMany({
        take: 6,
        orderBy: { id: "desc" },
        select: {
          id: true,
          user_id: true,
          certificate_id: true,
          institute_id: true,
          apply_date: true,
          status: true,
        },
      });

      const uIdsR = Array.from(new Set(recent.map((r) => r.user_id)));
      const cIdsR = Array.from(new Set(recent.map((r) => r.certificate_id)));
      const iIdsR = Array.from(new Set(recent.map((r) => r.institute_id)));

      const [uMapR, cMapR, iMapR] = await Promise.all([
        prisma.users
          .findMany({
            where: { id: { in: uIdsR } },
            select: { id: true, full_name: true },
          })
          .then(
            (x) => new Map(x.map((v) => [v.id, v.full_name || `User#${v.id}`]))
          ),
        prisma.certificates
          .findMany({
            where: { id: { in: cIdsR } },
            select: { id: true, name: true },
          })
          .then(
            (x) =>
              new Map(x.map((v) => [v.id, v.name || `Certificate#${v.id}`]))
          ),
        prisma.institutes
          .findMany({
            where: { id: { in: iIdsR } },
            select: { id: true, name: true },
          })
          .then(
            (x) => new Map(x.map((v) => [v.id, v.name || `Institute#${v.id}`]))
          ),
      ]);

      const recentRequests = recent.map((r) => ({
        id: r.id,
        applicant: uMapR.get(r.user_id) || `User#${r.user_id}`,
        certificateName:
          cMapR.get(r.certificate_id) || `Certificate#${r.certificate_id}`,
        instituteName:
          (r.institute_id ? iMapR.get(r.institute_id) : null) ||
          (r.institute_id ? `Institute#${r.institute_id}` : "—"),
        submitted: r.apply_date,
        status: r.status,
      }));

      // Pending requests count (non-final states)
      const pendingRequests = await prisma.apply_certificate.count({
        where: {
          status: {
            notIn: ["issued", "approved", "rejected", "completed"],
          },
        },
      });

      // Expiring users in next 30 days (across all institutes)
      const expRaw = await prisma.apply_certificate.findMany({
        where: { expiry_date: { not: null } },
        select: {
          id: true,
          user_id: true,
          certificate_id: true,
          institute_id: true,
          expiry_date: true,
          status: true,
        },
        orderBy: { id: "desc" },
        take: 2000,
      });

      const exp30 = expRaw
        .map((r) => ({ ...r, _d: parseYmd(r.expiry_date) }))
        .filter((r) => r._d && withinNextDays(r._d!, 30));

      const uIds = Array.from(new Set(exp30.map((r) => r.user_id)));
      const cIds = Array.from(new Set(exp30.map((r) => r.certificate_id)));
      const iIds = Array.from(new Set(exp30.map((r) => r.institute_id)));

      const [uMap, cMap, iMap] = await Promise.all([
        prisma.users
          .findMany({
            where: { id: { in: uIds } },
            select: { id: true, full_name: true },
          })
          .then(
            (x) => new Map(x.map((v) => [v.id, v.full_name || `User#${v.id}`]))
          ),
        prisma.certificates
          .findMany({
            where: { id: { in: cIds } },
            select: { id: true, name: true },
          })
          .then(
            (x) =>
              new Map(x.map((v) => [v.id, v.name || `Certificate#${v.id}`]))
          ),
        prisma.institutes
          .findMany({
            where: { id: { in: iIds } },
            select: { id: true, name: true },
          })
          .then(
            (x) => new Map(x.map((v) => [v.id, v.name || `Institute#${v.id}`]))
          ),
      ]);

      const expiringUsers = exp30
        .sort((a, b) => a._d!.getTime() - b._d!.getTime())
        .slice(0, 120)
        .map((e) => ({
          id: e.id,
          userId: e.user_id,
          userName: uMap.get(e.user_id) || `User#${e.user_id}`,
          certificateId: e.certificate_id,
          certificateName:
            cMap.get(e.certificate_id) || `Certificate#${e.certificate_id}`,
          instituteId: e.institute_id,
          instituteName:
            (e.institute_id ? iMap.get(e.institute_id) : null) ||
            (e.institute_id ? `Institute#${e.institute_id}` : "—"),
          expiryDate: e.expiry_date,
          status: e.status,
        }));

      return NextResponse.json({
        ok: true,
        role: "admin",
        stats: { totalUsers, partners, pendingRequests },
        admin: { recentRequests, expiringUsers },
      });
    }

    /* ================================ ATP ================================ */
    if (actor.role === "atp") {
      // Institutes owned by this ATP
      const myInst = await prisma.institutes.findMany({
        where: { user_id: actor.id },
        select: { id: true, name: true },
      });
      const instIds = myInst.map((i) => i.id);
      const instMap = new Map(myInst.map((i) => [i.id, i.name]));

      // Issuance rights: certificates enabled for these institutes
      const rights = instIds.length
        ? await prisma.certificates_institutes.findMany({
            where: { institute_id: { in: instIds } },
            orderBy: [{ institute_id: "asc" }, { id: "desc" }],
            select: {
              id: true,
              certificate_id: true,
              institute_id: true,
              status: true,
              applied_at: true,
              reviewed_at: true,
            },
          })
        : [];

      const certIds = Array.from(new Set(rights.map((r) => r.certificate_id)));
      const certMap = new Map(
        (
          await prisma.certificates.findMany({
            where: { id: { in: certIds } },
            select: { id: true, name: true, type: true },
          })
        ).map((c) => [c.id, { name: c.name, type: c.type }])
      );

      const issuanceRights = rights.map((r) => ({
        id: r.id,
        instituteId: r.institute_id,
        instituteName:
          instMap.get(r.institute_id) || `Institute#${r.institute_id}`,
        certificateId: r.certificate_id,
        certificateName:
          certMap.get(r.certificate_id)?.name ||
          `Certificate#${r.certificate_id}`,
        certificateType: certMap.get(r.certificate_id)?.type || null,
        statusInt: r.status,
        statusLabel: r.status === 1 ? "ENABLE" : "DISABLE",
        appliedAt: r.applied_at ? new Date(r.applied_at).toISOString() : null,
        reviewedAt: r.reviewed_at
          ? new Date(r.reviewed_at).toISOString()
          : null,
      }));

      // Expiring users in next 30 days under those institutes
      const expRaw = instIds.length
        ? await prisma.apply_certificate.findMany({
            where: {
              institute_id: { in: instIds },
              expiry_date: { not: null },
            },
            select: {
              id: true,
              user_id: true,
              certificate_id: true,
              institute_id: true,
              expiry_date: true,
              status: true,
            },
            orderBy: { id: "desc" },
            take: 2000,
          })
        : [];

      const exp30 = expRaw
        .map((r) => ({ ...r, _d: parseYmd(r.expiry_date) }))
        .filter((r) => r._d && withinNextDays(r._d!, 30));

      const uIds = Array.from(new Set(exp30.map((r) => r.user_id)));
      const cIds = Array.from(new Set(exp30.map((r) => r.certificate_id)));
      const [uMap, cMap] = await Promise.all([
        prisma.users
          .findMany({
            where: { id: { in: uIds } },
            select: { id: true, full_name: true },
          })
          .then(
            (x) => new Map(x.map((v) => [v.id, v.full_name || `User#${v.id}`]))
          ),
        prisma.certificates
          .findMany({
            where: { id: { in: cIds } },
            select: { id: true, name: true },
          })
          .then(
            (x) =>
              new Map(x.map((v) => [v.id, v.name || `Certificate#${v.id}`]))
          ),
      ]);

      const expiringUsers = exp30
        .sort((a, b) => a._d!.getTime() - b._d!.getTime())
        .slice(0, 120)
        .map((e) => ({
          id: e.id,
          userId: e.user_id,
          userName: uMap.get(e.user_id) || `User#${e.user_id}`,
          certificateId: e.certificate_id,
          certificateName:
            cMap.get(e.certificate_id) || `Certificate#${e.certificate_id}`,
          instituteId: e.institute_id,
          instituteName:
            instMap.get(e.institute_id) || `Institute#${e.institute_id}`,
          expiryDate: e.expiry_date,
          status: e.status,
        }));

      return NextResponse.json({
        ok: true,
        role: "atp",
        atp: {
          institutes: myInst.map((i) => ({ id: i.id, name: i.name })),
          rightsCount: issuanceRights.length,
          issuanceRights,
          expiringUsers,
        },
      });
    }

    /* ============================== ENGINEER/USER ============================== */
    const apps = await prisma.apply_certificate.findMany({
      where: { user_id: actor.id },
      orderBy: { id: "desc" },
      take: 10,
      select: {
        id: true,
        certificate_id: true,
        issue_date: true,
        expiry_date: true,
        status: true,
      },
    });

    const cIds = Array.from(new Set(apps.map((a) => a.certificate_id)));
    const cMap = new Map(
      (
        await prisma.certificates.findMany({
          where: { id: { in: cIds } },
          select: { id: true, name: true },
        })
      ).map((c) => [c.id, c.name || `Certificate#${c.id}`])
    );

    const myCertificates = apps.map((a) => ({
      id: a.id,
      certificateId: a.certificate_id,
      certificateName:
        cMap.get(a.certificate_id) || `Certificate#${a.certificate_id}`,
      issueDate: a.issue_date,
      expiryDate: a.expiry_date,
      status: a.status,
    }));

    const expiringSoon = myCertificates
      .map((c) => ({ ...c, _d: parseYmd(c.expiryDate) }))
      .filter((c) => c._d && withinNextDays(c._d!, 30))
      .slice(0, 20)
      .map((c) => ({
        id: c.id,
        certificateId: c.certificateId,
        certificateName: c.certificateName,
        expiryDate: c.expiryDate,
        status: c.status,
      }));

    return NextResponse.json({
      ok: true,
      role: "engineer",
      user: { myCertificates, expiringSoon },
    });
  } catch (e) {
    console.error("GET /api/dashboard/summary error:", e);
    return jsonErr("Failed to load summary", 500);
  }
}
