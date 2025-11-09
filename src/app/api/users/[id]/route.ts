// app/api/users/[id]/route.ts
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

export const runtime = "nodejs";

// helpers
function asPositiveInt(v: unknown) {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
}
function publicUser(u: any) {
  return {
    id: u.id,
    user_type: u.user_type,
    salutation: u.salutation,
    username: u.username,
    full_name: u.full_name,
    mobile: u.mobile,
    email: u.email,
    company: u.company,
    country: u.country,
    department: u.department,
    designation: u.designation,
    telephone: u.telephone,
    address: u.address,
    zip: u.zip,
    role: u.role, // app role (permissions)
    scale: u.scale, // org strength
    prodexp: u.prodexp, // years of IPv6 experience
    email_code: u.email_code,
    type: u.type,
    type_2: u.type_2, // free-form tag (we can repurpose as “role in org” if desired)
    profile: u.profile,
    date: u.date,
    status: u.status,
  };
}
function humanizePrismaError(e: any) {
  if (e?.code === "P2002" && Array.isArray(e?.meta?.target)) {
    return `Unique constraint failed: ${e.meta.target.join(", ")}`;
  }
  return "Database error";
}

// Zod helpers
const optStrSkip = (max = 255) =>
  z
    .preprocess((v) => (v === "" ? undefined : v), z.string().trim().max(max))
    .optional();

const optStrNull = (max = 255) =>
  z
    .preprocess(
      (v) => (v === "" ? null : v),
      z.string().trim().max(max).nullable()
    )
    .optional();

const USERNAME_RE = /^[a-z0-9._-]+$/i;

// PATCH schema — only the fields you want to edit, all optional/forgiving
const patchSchema = z.object({
  salutation: optStrNull(32), // "" -> null
  full_name: optStrSkip(255), // "" -> skip (keep DB)
  mobile: optStrSkip(32),
  telephone: optStrNull(32), // "" -> null
  username: z
    .preprocess(
      (v) => (v === "" ? undefined : v),
      z.string().trim().min(3).max(50).regex(USERNAME_RE)
    )
    .optional(),
  email: z
    .preprocess((v) => (v === "" ? undefined : v), z.string().email())
    .optional(),
  // ATP/ATeP Name -> assuming "company"
  company: optStrSkip(255),
  // Company Strength (org strength)
  scale: optStrNull(32), // "" -> null
  department: optStrSkip(255),
  designation: optStrSkip(255),
  // Role in Organization: pick a field—type_2 is safest (free-form)
  type_2: optStrSkip(255),
  // IPv6 Experience
  prodexp: optStrNull(32), // "" -> null
  country: optStrSkip(64),
  address: optStrSkip(2000),
  zip: optStrNull(32), // "" -> null

  // keep these tolerant; they may be present from the UI but you don’t “need” them
  status: z.coerce
    .number()
    .int()
    .refine((v) => v === 0 || v === 1, "status must be 0 or 1")
    .optional(),
  user_type: z.coerce.number().int().optional(),
  type: z.coerce.number().int().optional(),
  // profile left out on purpose; add if you want it editable here
});

export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const { id: idStr } = await ctx.params;
    const id = asPositiveInt(idStr);
    if (!id)
      return NextResponse.json(
        { ok: false, error: "Invalid user id" },
        { status: 400 }
      );

    const user = await prisma.users.findUnique({
      where: { id },
      select: {
        id: true,
        user_type: true,
        salutation: true,
        username: true,
        full_name: true,
        mobile: true,
        email: true,
        company: true,
        country: true,
        department: true,
        designation: true,
        telephone: true,
        address: true,
        zip: true,
        role: true,
        scale: true,
        prodexp: true,
        email_code: true,
        type: true,
        type_2: true,
        profile: true,
        date: true,
        status: true,
      },
    });
    if (!user)
      return NextResponse.json(
        { ok: false, error: "User not found" },
        { status: 404 }
      );

    return NextResponse.json({ ok: true, user: publicUser(user) });
  } catch (e) {
    console.error("GET /api/users/[id] error:", e);
    return NextResponse.json(
      { ok: false, error: "Failed to fetch user" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const { id: idStr } = await ctx.params;
    const id = asPositiveInt(idStr);
    if (!id)
      return NextResponse.json(
        { ok: false, error: "Invalid user id" },
        { status: 400 }
      );

    const raw = await req.json().catch(() => null);
    if (!raw || typeof raw !== "object")
      return NextResponse.json(
        { ok: false, error: "Invalid JSON body" },
        { status: 400 }
      );

    const parsed = patchSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "Validation failed",
          details: parsed.error.flatten(),
          receivedKeys: Object.keys(raw),
        },
        { status: 422 }
      );
    }

    // ensure user exists
    const exists = await prisma.users.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!exists)
      return NextResponse.json(
        { ok: false, error: "User not found" },
        { status: 404 }
      );

    // build clean data: drop undefined so Prisma doesn't touch those fields
    const data = Object.fromEntries(
      Object.entries(parsed.data).filter(([, v]) => v !== undefined)
    );

    // perform update
    const updated = await prisma.users.update({
      where: { id },
      data,
      select: {
        id: true,
        user_type: true,
        salutation: true,
        username: true,
        full_name: true,
        mobile: true,
        email: true,
        company: true,
        country: true,
        department: true,
        designation: true,
        telephone: true,
        address: true,
        zip: true,
        role: true,
        scale: true,
        prodexp: true,
        email_code: true,
        type: true,
        type_2: true,
        profile: true,
        date: true,
        status: true,
      },
    });

    return NextResponse.json({ ok: true, user: publicUser(updated) });
  } catch (e: any) {
    console.error("PATCH /api/users/[id] error:", e);
    return NextResponse.json(
      { ok: false, error: humanizePrismaError(e) },
      { status: 400 }
    );
  }
}
