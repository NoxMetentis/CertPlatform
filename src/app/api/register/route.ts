// app/api/register/route.ts
import { COUNTRIES } from "@/lib/countries";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

export const runtime = "nodejs";

/* ------------------------------ validators ------------------------------ */
const noAngleBrackets = (s: string) => !/[<>]/.test(s);
const USERNAME_RE = /^[a-z0-9._-]+$/i;

// Accept undefined/null/"", trim to string ("" if empty). Optionally bracket-check.
const optionalTrimmed = (max: number, withBracketCheck = false) =>
  z
    .union([z.string(), z.undefined(), z.null()])
    .transform((v) => (typeof v === "string" ? v.trim() : ""))
    .pipe(
      withBracketCheck
        ? z.string().max(max).refine(noAngleBrackets, "Invalid characters")
        : z.string().max(max)
    );

/* ------------------------------ base schema ----------------------------- */
const base = {
  salutation: z.string().trim().optional().nullable(),

  full_name: z
    .string()
    .trim()
    .min(2)
    .max(250)
    .refine(noAngleBrackets, "Invalid characters"),

  mobile: z.string().trim().min(5).max(32),

  email: z.string().trim().toLowerCase().email(),

  company: z
    .string()
    .trim()
    .min(2)
    .max(250)
    .refine(noAngleBrackets, "Invalid characters"),

  // OPTIONAL in UI → OPTIONAL here, trimmed + bracket check, no min
  role: optionalTrimmed(250, true),

  country: z
    .string()
    .trim()
    .refine((v) => COUNTRIES.includes(v), { message: "Invalid country" }),

  // OPTIONAL in UI → OPTIONAL here (no min), trimmed
  zip: optionalTrimmed(32),

  // OPTIONAL in UI → OPTIONAL here (no min), trimmed
  address: optionalTrimmed(2000),

  username: z.string().trim().toLowerCase().min(3).max(50).regex(USERNAME_RE),

  password: z.string().min(8).max(128),

  prodexp: z.string().trim().max(32).optional().nullable(),
};

const schemaUser = z.object({
  user_type: z.literal(3),
  ...base,
});

const schemaAtp = z.object({
  user_type: z.literal(2),
  accountType: z.union([z.literal("ATP"), z.literal("ATeP")], {
    message: "Select account type",
  }),
  ...base,
});

const schema = z.union([schemaUser, schemaAtp]);

/* ------------------------------ helpers ------------------------------ */
type AccountType = "ATP" | "ATeP";
function toType2(userType: number, accountType?: AccountType | null) {
  if (userType === 2) return accountType === "ATP" ? "atp" : "atep";
  return "engg";
}

/* --------------------------------- POST -------------------------------- */
export async function POST(req: NextRequest) {
  try {
    if (!req.headers.get("content-type")?.includes("application/json")) {
      return NextResponse.json(
        { error: "Unsupported content type" },
        { status: 415 }
      );
    }

    const raw = await req.text();
    if (raw.length > 64 * 1024) {
      return NextResponse.json({ error: "Payload too large" }, { status: 413 });
    }

    const json = JSON.parse(raw);
    const data = schema.parse(json);

    // Duplicate (username/email)
    const existingUser = await prisma.users.findFirst({
      where: { OR: [{ username: data.username }, { email: data.email }] },
      select: { id: true, username: true, email: true },
    });
    if (existingUser) {
      const clash =
        existingUser.username.toLowerCase() === data.username
          ? "username"
          : existingUser.email.toLowerCase() === data.email
            ? "email"
            : "account";
      return NextResponse.json(
        { error: `That ${clash} is already registered.` },
        { status: 409 }
      );
    }

    // Require pre-verification (done in /verify-code)
    const vrec = await prisma.email_verifications.findUnique({
      where: { email: data.email },
      select: { verified: true },
    });
    if (!vrec || !vrec.verified) {
      return NextResponse.json(
        { error: "Please verify your email first." },
        { status: 400 }
      );
    }

    const hashed = await bcrypt.hash(data.password, 10);

    // Create user (+ institute if ATP/ATeP) in a transaction
    const result = await prisma.$transaction(async (tx) => {
      const createdUser = await tx.users.create({
        data: {
          user_type: data.user_type,
          salutation: data.salutation ?? null,
          username: data.username,
          password: hashed,
          full_name: data.full_name,
          mobile: data.mobile,
          email: data.email,
          company: data.company,
          country: data.country,

          // legacy/removed fields stabilized
          department: "",
          designation: "",
          telephone: null,

          // OPTIONALs: pass "" if column is NOT NULL
          address: data.address ?? "",
          zip: data.zip ?? "",
          role: data.role ?? "",

          scale: "",
          prodexp: data.prodexp ?? "",
          email_code: null,
          type: 0,
          type_2:
            "accountType" in data
              ? toType2(data.user_type, data.accountType)
              : "engg",
          profile: "images/profile/dpic.jpg",
          status: 1,
        },
        select: { id: true, username: true, email: true },
      });

      // If ATP/ATeP, create institutes row
      if ("accountType" in data) {
        await tx.institutes.create({
          data: {
            user_id: createdUser.id,
            name: data.company, // institutes.name likely unique
            scale: null,
            country: data.country,
            status: 1,
          },
        });
      }

      // Cleanup verification row (best-effort)
      await tx.email_verifications
        .delete({ where: { email: data.email } })
        .catch(() => {});

      return createdUser;
    });

    return NextResponse.json({ ok: true, user: result });
  } catch (err: any) {
    console.error("POST /api/register error:", err);

    if (err?.name === "ZodError") {
      return NextResponse.json(
        { error: err.errors?.[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    // Prisma unique constraint, etc.
    if (err?.code === "P2002") {
      const target = Array.isArray(err?.meta?.target)
        ? err.meta.target.join(", ")
        : "value";
      return NextResponse.json(
        { error: `Duplicate entry (${target}) violates unique constraint.` },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { error: "Registration failed." },
      { status: 500 }
    );
  }
}
