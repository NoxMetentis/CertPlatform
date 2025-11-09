// lib/vouchers.ts
import { prisma } from "@/lib/prisma";

export function normalizeVoucherCode(raw: string) {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "");
}

const DBG = process.env.VOUCHER_DEBUG === "1";

// keep norm for internal use (or delete it and use normalizeVoucherCode directly)
function norm(raw: string) {
  return normalizeVoucherCode(raw);
}

/**
 * Mark a voucher as used by a specific user.
 * Returns { ok, reason?, id? } for debugging.
 */
export async function markVoucherUsed(opts: { code: string; userId: number }) {
  const code = norm(opts.code);
  if (DBG)
    console.log("[voucher] markVoucherUsed IN", {
      raw: opts.code,
      norm: code,
      userId: opts.userId,
    });

  if (!code || !opts.userId) {
    if (DBG) console.warn("[voucher] markVoucherUsed bad-args");
    return { ok: false, reason: "BAD_ARGS" as const };
  }

  try {
    const rows = await prisma.$queryRaw<Array<{ id: number }>>`
      SELECT id
      FROM voucher
      WHERE REPLACE(UPPER(voucher_code), '-', '') = ${code}
      LIMIT 1
    `;
    const v = rows?.[0];

    if (!v) {
      if (DBG) console.warn("[voucher] not found for code", code);
      return { ok: false, reason: "NOT_FOUND" as const };
    }

    const upd = await prisma.voucher.update({
      where: { id: v.id },
      data: { used_by: opts.userId, used_date: new Date() },
      select: { id: true, used_by: true, used_date: true, status: true },
    });

    if (DBG) console.log("[voucher] marked used", upd);
    return { ok: true, id: v.id as number };
  } catch (e: any) {
    console.error("[voucher] markVoucherUsed ERROR", e?.message, e);
    return { ok: false, reason: "DB_ERR" as const };
  }
}
