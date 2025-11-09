// lib/atp_rights.ts
import { prisma } from "@/lib/prisma";

function daysBetweenUTC(a: Date, b: Date) {
  const ms = b.getTime() - a.getTime();
  return Math.ceil(ms / (24 * 60 * 60 * 1000));
}

export async function getAtpRightsStatus(instituteId: number) {
  const inst = await prisma.institutes.findUnique({
    where: { id: instituteId },
    select: { id: true, rights_activated_at: true, rights_active_until: true },
  });
  if (!inst) return null;

  const start = inst.rights_activated_at
    ? new Date(inst.rights_activated_at)
    : null;
  const end = inst.rights_active_until
    ? new Date(inst.rights_active_until)
    : null;

  const now = new Date();
  const active = !!(end && end.getTime() >= now.getTime());
  const daysLeft = end ? Math.max(0, daysBetweenUTC(now, end)) : null;

  return {
    instituteId: inst.id,
    active,
    windowStart: start,
    windowEnd: end,
    daysLeft,
    firstActivationRequired: !active,
    priceUsd: !active ? 1500 : 0,
  };
}
