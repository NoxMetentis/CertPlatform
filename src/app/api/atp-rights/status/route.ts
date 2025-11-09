import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRICE_FIRST_ACTIVATION_USD = 1500;

function endOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const instituteId = Number(searchParams.get("instituteId") || 0);
    if (!instituteId) {
      return NextResponse.json(
        { ok: false, error: "Missing instituteId" },
        { status: 400 }
      );
    }

    // get institute rights window
    const inst = await prisma.institutes.findUnique({
      where: { id: instituteId },
      select: {
        id: true,
        rights_activated_at: true,
        rights_active_until: true,
      },
    });
    if (!inst) {
      return NextResponse.json(
        { ok: false, error: "Institute not found" },
        { status: 404 }
      );
    }

    const now = new Date();
    const activeUntil = inst.rights_active_until
      ? endOfDay(new Date(inst.rights_active_until))
      : null;
    const active =
      !!inst.rights_activated_at &&
      !!activeUntil &&
      activeUntil.getTime() >= now.getTime();

    // If currently active: renewal path is free
    if (active) {
      return NextResponse.json({
        ok: true,
        data: {
          active: true,
          windowStart: inst.rights_activated_at?.toISOString() ?? null,
          windowEnd: activeUntil?.toISOString() ?? null,
          daysLeft: activeUntil
            ? Math.max(
                0,
                Math.ceil((activeUntil.getTime() - now.getTime()) / 86400000)
              )
            : null,
          firstActivationRequired: false,
          priceUsd: 0,
        },
      });
    }

    // Not active: do we have a previously captured payment for ATP_RIGHTS?
    const anyCaptured = await prisma.payment.findFirst({
      where: {
        instituteId,
        purpose: "ATP_RIGHTS",
        status: "captured",
      },
      select: { id: true },
    });

    // If none captured earlier -> first activation required @ 1500
    // If you want renewals after expiry to be free, keep this as true ⇒ price 1500
    const firstActivationRequired = !anyCaptured;

    return NextResponse.json({
      ok: true,
      data: {
        active: false,
        windowStart: inst.rights_activated_at?.toISOString() ?? null,
        windowEnd: activeUntil?.toISOString() ?? null,
        daysLeft: null,
        firstActivationRequired,
        priceUsd: firstActivationRequired ? PRICE_FIRST_ACTIVATION_USD : 0,
      },
    });
  } catch (err) {
    console.error("GET /api/atp-rights/status error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to load status." },
      { status: 500 }
    );
  }
}
