// app/api/auth/login/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { z, ZodError } from "zod";

export const runtime = "nodejs";

// Accept BOTH shapes (back-compat):
//  - { email, password, rememberMe? }
//  - { identifier, password, rememberMe? }  // identifier can be email OR username
const loginSchemaFlexible = z
  .object({
    identifier: z.string().trim().min(1).optional(),
    email: z.string().trim().min(1).optional(),
    password: z.string().min(1, "Missing password"),
    rememberMe: z.boolean().optional().default(false),
  })
  .refine((v) => !!(v.identifier || v.email), {
    message: "Missing identifier/email",
  });

function jsonError(message: string, status = 400) {
  return NextResponse.json({ ok: false, error: message }, { status });
}

function looksLikeBcrypt(hash: string | null | undefined) {
  return !!hash && /^\$2[aby]\$[0-9]{2}\$[./A-Za-z0-9]{53}$/.test(hash);
}

const cookieMaxAge = (remember?: boolean) =>
  remember ? 60 * 60 * 24 * 30 : 60 * 60 * 4; // 30d or 4h

const secureCookie = process.env.NODE_ENV === "production"; // allow cookies on http://localhost in dev

export async function POST(req: NextRequest) {
  try {
    // ---- Hardening: content type + tiny body limit ----
    if (!req.headers.get("content-type")?.includes("application/json")) {
      return jsonError("Unsupported content type", 415);
    }
    const raw = await req.text();
    if (raw.length > 16 * 1024) return jsonError("Payload too large", 413);

    const body = JSON.parse(raw);
    const parsed = loginSchemaFlexible.safeParse(body);
    if (!parsed.success) {
      const msg = parsed.error.issues?.[0]?.message ?? "Invalid input";
      return jsonError(msg, 400);
    }

    const { identifier, email, password, rememberMe } = parsed.data;

    // Normalize input:
    // - For email, compare in lowercase.
    // - For username, compare *as typed* (some DBs are case-sensitive).
    const rawId = (identifier ?? email!)!.trim();
    const idLower = rawId.toLowerCase();

    // ======================== ADMINISTRATOR =========================
    // Login by email (lowercased) OR username (raw). Must be ACTIVE.
    const admin = await prisma.administrator.findFirst({
      where: {
        OR: [{ email: idLower }, { username: rawId }],
      },
      select: {
        id: true,
        first_name: true,
        last_name: true,
        email: true,
        username: true,
        password: true,
        status: true, // "ACTIVE" | "INACTIVE"
      },
    });

    if (admin && admin.status === "ACTIVE") {
      let passOk = false;

      if (looksLikeBcrypt(admin.password)) {
        passOk = await bcrypt.compare(password, admin.password);
      } else {
        // Legacy plaintext fallback + auto-migrate to bcrypt
        passOk = password === admin.password;
        if (passOk) {
          const newHash = await bcrypt.hash(password, 10);
          await prisma.administrator
            .update({ where: { email: admin.email }, data: { password: newHash } })
            .catch(() => {});
        }
      }

      if (passOk) {
        const userSafe = {
          id: admin.id,
          name: `${admin.first_name} ${admin.last_name}`.trim(),
          email: admin.email,
          username: admin.username,
          role: "admin" as const,
        };

        const res = NextResponse.json({ ok: true, user: userSafe });

        // Minimal identity cookies for server routes
        res.cookies.set("actor_id", String(userSafe.id), {
          path: "/",
          sameSite: "lax",
          httpOnly: true,
          secure: secureCookie,
          maxAge: cookieMaxAge(rememberMe),
        });
        res.cookies.set("actor_email", userSafe.email, {
          path: "/",
          sameSite: "lax",
          httpOnly: true,
          secure: secureCookie,
          maxAge: cookieMaxAge(rememberMe),
        });
        res.cookies.set("actor_role", userSafe.role, {
          path: "/",
          sameSite: "lax",
          httpOnly: true,
          secure: secureCookie,
          maxAge: cookieMaxAge(rememberMe),
        });

        // (Optional) simple flag your middleware already uses
        res.cookies.set("auth_user", "1", {
          path: "/",
          sameSite: "lax",
          secure: secureCookie,
          maxAge: cookieMaxAge(rememberMe),
        });

        return res;
      }
    }

    // ============================ USERS ============================
    // Login by email (lowercased) OR username (raw). Must have status = 1.
    const user = await prisma.users.findFirst({
      where: {
        OR: [{ email: idLower }, { username: rawId }],
      },
      select: {
        id: true,
        full_name: true,
        email: true,
        username: true,
        password: true,
        status: true,    // 1 = active
        user_type: true, // 2 = atp, 3 = engineer
        company: true,
        profile: true,
      },
    });

    if (user && user.status === 1) {
      let passOk = false;

      if (looksLikeBcrypt(user.password)) {
        passOk = await bcrypt.compare(password, user.password);
      } else {
        // Legacy plaintext fallback + auto-migrate to bcrypt
        passOk = password === user.password;
        if (passOk) {
          const newHash = await bcrypt.hash(password, 10);
          await prisma.users
            .update({ where: { id: user.id }, data: { password: newHash } })
            .catch(() => {});
        }
      }

      if (passOk) {
        const role =
          user.user_type === 2 ? ("atp" as const)
          : user.user_type === 3 ? ("engineer" as const)
          : ("user" as const);

        const userSafe = {
          id: user.id,
          name: user.full_name,
          email: user.email,
          username: user.username,
          role,
          profile: user.profile,
          company: user.company,
        };

        const res = NextResponse.json({ ok: true, user: userSafe });

        // Minimal identity cookies for server routes
        res.cookies.set("actor_id", String(userSafe.id), {
          path: "/",
          sameSite: "lax",
          httpOnly: true,
          secure: secureCookie,
          maxAge: cookieMaxAge(rememberMe),
        });
        res.cookies.set("actor_email", userSafe.email, {
          path: "/",
          sameSite: "lax",
          httpOnly: true,
          secure: secureCookie,
          maxAge: cookieMaxAge(rememberMe),
        });
        res.cookies.set("actor_role", userSafe.role, {
          path: "/",
          sameSite: "lax",
          httpOnly: true,
          secure: secureCookie,
          maxAge: cookieMaxAge(rememberMe),
        });

        // (Optional) simple flag your middleware already uses
        res.cookies.set("auth_user", "1", {
          path: "/",
          sameSite: "lax",
          secure: secureCookie,
          maxAge: cookieMaxAge(rememberMe),
        });

        return res;
      }
    }

    // Uniform error (avoid user enumeration)
    return jsonError("Invalid credentials.", 401);
  } catch (err: any) {
    if (err instanceof ZodError) {
      const msg = err.issues?.[0]?.message ?? "Invalid input";
      return jsonError(msg, 400);
    }
    console.error("POST /api/auth/login error:", err);
    return jsonError("Login failed.", 500);
  }
}
