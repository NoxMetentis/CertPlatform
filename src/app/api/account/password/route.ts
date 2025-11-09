// app/api/account/password/route.ts
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { z, ZodError } from "zod";

export const runtime = "nodejs";

const schema = z.object({
  userId: z.number().int().positive(),
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(8, "New password must be at least 8 characters"),
});

type VerifyResult = { ok: true } | { ok: false; code: number; error: string };

function j(data: any, status = 200) {
  return NextResponse.json(data, { status });
}

function looksLikeBcrypt(hash: string | null | undefined): boolean {
  return !!hash && /^\$2[aby]\$[0-9]{2}\$[./A-Za-z0-9]{53}$/.test(hash);
}

/**
 * Verify the current password against the current hash (supports legacy plaintext),
 * prevent reusing the same password, and persist the new bcrypt hash via `save`.
 */
async function verifyAndUpdatePassword(
  currentPassword: string,
  newPassword: string,
  currentHash: string | null,
  save: (hash: string) => Promise<void>
): Promise<VerifyResult> {
  // 1) Verify current
  let currentOk = false;

  if (looksLikeBcrypt(currentHash)) {
    currentOk = await bcrypt.compare(currentPassword, currentHash as string);
  } else {
    // legacy plaintext
    currentOk = currentPassword === (currentHash || "");
    // auto-migrate legacy → bcrypt on successful check
    if (currentOk) {
      const upgraded = await bcrypt.hash(currentPassword, 10);
      await save(upgraded);
    }
  }

  if (!currentOk) {
    return { ok: false, code: 401, error: "Current password is incorrect" };
  }

  // 2) Prevent reuse
  if (looksLikeBcrypt(currentHash)) {
    const sameAsOld = await bcrypt.compare(newPassword, currentHash as string);
    if (sameAsOld) {
      return { ok: false, code: 400, error: "New password must be different" };
    }
  } else if (newPassword === (currentHash || "")) {
    return { ok: false, code: 400, error: "New password must be different" };
  }

  // 3) Persist new bcrypt hash
  const hashed = await bcrypt.hash(newPassword, 12);
  await save(hashed);

  return { ok: true };
}

export async function PATCH(req: NextRequest) {
  try {
    if (!req.headers.get("content-type")?.includes("application/json")) {
      return j({ ok: false, error: "Unsupported content type" }, 415);
    }

    const raw = await req.text();
    if (raw.length > 16 * 1024) {
      return j({ ok: false, error: "Payload too large" }, 413);
    }

    const body = JSON.parse(raw);
    const { userId, currentPassword, newPassword } = schema.parse(body);

    // Try USERS first
    const u = await prisma.users.findUnique({
      where: { id: userId },
      select: { id: true, password: true, status: true },
    });

    if (u) {
      if (typeof u.status === "number" && u.status !== 1) {
        return j({ ok: false, error: "Account is not active" }, 403);
      }

      const result = await verifyAndUpdatePassword(
        currentPassword,
        newPassword,
        u.password,
        async (hash) => {
          await prisma.users.update({
            where: { id: u.id },
            data: { password: hash },
          });
        }
      );

      if (!result.ok) return j({ ok: false, error: result.error }, result.code);
      return j({ ok: true, message: "Password updated" });
    }

    // Fallback: ADMINISTRATOR table
    const a = await prisma.administrator.findUnique({
      where: { id: userId },
      select: { id: true, password: true, status: true },
    });

    if (!a) return j({ ok: false, error: "User not found" }, 404);

    if (typeof a.status === "number" && a.status !== 1) {
      return j({ ok: false, error: "Account is not active" }, 403);
    }

    const result = await verifyAndUpdatePassword(
      currentPassword,
      newPassword,
      a.password,
      async (hash) => {
        await prisma.administrator.update({
          where: { id: a.id },
          data: { password: hash },
        });
      }
    );

    if (!result.ok) return j({ ok: false, error: result.error }, result.code);
    return j({ ok: true, message: "Password updated" });
  } catch (err: any) {
    if (err instanceof ZodError) {
      const msg = err.issues?.[0]?.message ?? "Invalid input";
      return j({ ok: false, error: msg }, 400);
    }
    console.error("PATCH /api/account/password error:", err);
    return j({ ok: false, error: "Failed to change password" }, 500);
  }
}
