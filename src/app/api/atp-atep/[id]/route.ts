// app/api/atp-atep/[id]/route.ts
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

export const runtime = "nodejs";

function asPositiveInt(v: unknown) {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function humanizePrismaError(e: any) {
  if (e?.code === "P2002" && Array.isArray(e?.meta?.target)) {
    return `Unique constraint failed: ${e.meta.target.join(", ")}`;
  }
  return "Database error";
}

function merge(user: any, inst: any) {
  return {
    id: user.id,
    user_type: user.user_type,
    salutation: user.salutation,
    username: user.username,
    full_name: user.full_name,
    mobile: user.mobile,
    email: user.email,
    company: user.company,
    country: user.country,
    department: user.department,
    designation: user.designation,
    telephone: user.telephone,
    address: user.address,
    zip: user.zip,
    role: user.role,
    scale: user.scale,
    prodexp: user.prodexp,
    type: user.type,
    type_2: user.type_2,
    profile: user.profile,
    status: user.status,

    instituteId: inst?.id ?? null,
    instituteName: inst?.name ?? user.company,
    instituteCountry: inst?.country ?? user.country,
    instituteScale: inst?.scale ?? user.scale,
    instituteStatus: inst?.status ?? null,
  };
}

const nullableText = z
  .string()
  .trim()
  .max(255)
  .optional()
  .or(z.literal("").transform(() => null));

const textOpt = (max = 255) => z.string().trim().max(max).optional();

const intLike = z.union([
  z.number().int(),
  z
    .string()
    .regex(/^\d+$/)
    .transform((s) => parseInt(s, 10)),
]);

/** PATCH payload: update both users + institutes */
const patchSchema = z
  .object({
    // users columns
    username: z.string().trim().min(3).max(50).optional(),
    full_name: textOpt(250),
    salutation: nullableText,
    mobile: textOpt(32),
    email: z.string().email().optional(),
    company: textOpt(255),
    country: textOpt(32),
    department: textOpt(255),
    designation: textOpt(255),
    telephone: nullableText,
    address: textOpt(2000),
    zip: nullableText,
    role: textOpt(32),
    scale: nullableText,
    prodexp: nullableText,
    type: intLike.optional(),
    type_2: textOpt(255),
    profile: textOpt(200),
    status: intLike.optional().refine((v) => v === 0 || v === 1, {
      message: "status must be 0 or 1",
    }),

    // institutes “overlay”
    instituteName: textOpt(255),
    instituteCountry: textOpt(255),
    instituteScale: nullableText,
    instituteStatus: intLike.optional().refine((v) => v === 0 || v === 1, {
      message: "instituteStatus must be 0 or 1",
    }),
  })
  .strict();

export async function GET(
  _req: NextRequest,
  ctx: { params: { id: string } } | { params: Promise<{ id: string }> }
) {
  try {
    const raw: any = (ctx as any).params;
    const params = typeof raw?.then === "function" ? await raw : raw;
    const id = asPositiveInt(params?.id);
    if (!id)
      return NextResponse.json(
        { ok: false, error: "Invalid id" },
        { status: 400 }
      );

    const user = await prisma.users.findFirst({
      where: { id, user_type: 2 },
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
        type: true,
        type_2: true,
        profile: true,
        status: true,
      },
    });
    if (!user)
      return NextResponse.json(
        { ok: false, error: "ATP/ATeP not found" },
        { status: 404 }
      );

    const inst = await prisma.institutes.findFirst({
      where: { user_id: user.id },
      select: {
        id: true,
        user_id: true,
        name: true,
        country: true,
        scale: true,
        status: true,
      },
    });

    return NextResponse.json({ ok: true, user: merge(user, inst) });
  } catch (e) {
    console.error("GET /api/atp-atep/[id] error:", e);
    return NextResponse.json(
      { ok: false, error: "Failed to fetch ATP/ATeP" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  ctx: { params: { id: string } } | { params: Promise<{ id: string }> }
) {
  try {
    const raw: any = (ctx as any).params;
    const params = typeof raw?.then === "function" ? await raw : raw;
    const id = asPositiveInt(params?.id);
    if (!id)
      return NextResponse.json(
        { ok: false, error: "Invalid id" },
        { status: 400 }
      );

    const json = await req.json().catch(() => null);
    if (!json || typeof json !== "object") {
      return NextResponse.json(
        { ok: false, error: "Invalid JSON body" },
        { status: 400 }
      );
    }

    const parsed = patchSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "Validation failed",
          details: parsed.error.flatten(),
        },
        { status: 422 }
      );
    }

    const exists = await prisma.users.findFirst({
      where: { id, user_type: 2 },
      select: { id: true },
    });
    if (!exists)
      return NextResponse.json(
        { ok: false, error: "ATP/ATeP not found" },
        { status: 404 }
      );

    const dataUser: any = {};
    const d = parsed.data;
    // copy only user fields (ignore institute fields here)
    for (const k of [
      "username",
      "full_name",
      "salutation",
      "mobile",
      "email",
      "company",
      "country",
      "department",
      "designation",
      "telephone",
      "address",
      "zip",
      "role",
      "scale",
      "prodexp",
      "type",
      "type_2",
      "profile",
      "status",
    ] as const) {
      if (d[k] !== undefined) dataUser[k] = d[k];
    }

    const updated = await prisma.$transaction(async (tx) => {
      const user = await tx.users.update({
        where: { id },
        data: dataUser,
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
          type: true,
          type_2: true,
          profile: true,
          status: true,
        },
      });

      const existingInst = await tx.institutes.findFirst({
        where: { user_id: id },
        select: { id: true },
      });

      const instData: any = {};
      if (d.instituteName !== undefined || d.company !== undefined) {
        instData.name = d.instituteName ?? d.company ?? user.company;
      }
      if (d.instituteCountry !== undefined || d.country !== undefined) {
        instData.country = d.instituteCountry ?? d.country ?? user.country;
      }
      if (d.instituteScale !== undefined || d.scale !== undefined) {
        instData.scale = d.instituteScale ?? d.scale ?? user.scale ?? null;
      }
      if (d.instituteStatus !== undefined || d.status !== undefined) {
        instData.status = d.instituteStatus ?? d.status ?? user.status;
      }

      let institute = null;
      if (Object.keys(instData).length > 0 || !existingInst) {
        if (existingInst) {
          institute = await tx.institutes.update({
            where: { id: existingInst.id },
            data: instData,
          });
        } else {
          institute = await tx.institutes.create({
            data: {
              user_id: id,
              name: instData.name ?? user.company,
              country: instData.country ?? user.country,
              scale: instData.scale ?? user.scale ?? null,
              status: instData.status ?? user.status,
            },
          });
        }
      } else {
        institute = await tx.institutes.findFirst({
          where: { user_id: id },
        });
      }

      return { user, institute };
    });

    return NextResponse.json({
      ok: true,
      user: merge(updated.user, updated.institute),
    });
  } catch (e: any) {
    console.error("PATCH /api/atp-atep/[id] error:", e);
    return NextResponse.json(
      { ok: false, error: humanizePrismaError(e) },
      { status: 400 }
    );
  }
}
