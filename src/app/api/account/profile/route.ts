// app/api/account/profile/route.ts
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

export const runtime = "nodejs";

const profileUpdateSchema = z.object({
  userId: z.number().int().positive(),
  salutation: z.string().max(32).optional().nullable(),
  name: z.string().min(2).max(250),
  email: z.string().email().max(50),
  mobile: z.string().max(32).optional().nullable(),
  telephone: z.string().max(32).optional().nullable(),
  company: z.string().max(255).optional().nullable(),
  country: z.string().max(32).optional().nullable(),
  department: z.string().max(255).optional().nullable(),
  designation: z.string().max(255).optional().nullable(),
  address: z.string().max(2000).optional().nullable(),
  zip: z.string().max(32).optional().nullable(),
  scale: z.string().max(32).optional().nullable(),
  prodexp: z.string().max(32).optional().nullable(),
  profile: z.string().max(200).optional().nullable(),
});

function j(data: any, status = 200) {
  return NextResponse.json(data, { status });
}

/** Split "Full Name" into { first_name, last_name } for administrator table */
function splitName(full: string) {
  const s = full.trim().replace(/\s+/g, " ");
  const i = s.lastIndexOf(" ");
  if (i <= 0) return { first_name: s, last_name: "" };
  return { first_name: s.slice(0, i), last_name: s.slice(i + 1) };
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = Number(searchParams.get("userId") || 0);
    if (!userId) return j({ ok: false, error: "Missing userId" }, 400);

    // Try regular users (richer profile schema)
    const u = await prisma.users.findUnique({
      where: { id: userId },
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

    if (u) {
      return j({
        ok: true,
        data: {
          id: u.id,
          user_type: u.user_type,
          salutation: u.salutation,
          username: u.username,
          name: u.full_name,
          mobile: u.mobile,
          email: u.email,
          company: u.company,
          country: u.country,
          department: u.department,
          designation: u.designation,
          telephone: u.telephone,
          address: u.address,
          zip: u.zip,
          role: u.role,
          scale: u.scale,
          prodexp: u.prodexp,
          email_code: u.email_code,
          type: u.type,
          type_2: u.type_2,
          profile: u.profile,
          memberSince: u.date,
          status: u.status,
          table: "users",
        },
      });
    }

    // Fallback to administrator (different columns!)
    const a = await prisma.administrator.findUnique({
      where: { id: userId },
      select: {
        id: true,
        salutation: true,
        username: true,
        email: true,
        mobile: true,
        country: true,
        profile: true,
        date: true,
        status: true,
        first_name: true,
        last_name: true,
      },
    });

    if (!a) return j({ ok: false, error: "User not found" }, 404);

    return j({
      ok: true,
      data: {
        id: a.id,
        salutation: a.salutation,
        username: a.username,
        name: [a.first_name, a.last_name].filter(Boolean).join(" "),
        mobile: a.mobile,
        email: a.email,
        company: "", // not on admin
        country: a.country,
        department: "",
        designation: "",
        telephone: "",
        address: "",
        zip: "",
        role: "admin",
        scale: "",
        prodexp: "",
        email_code: undefined,
        type: undefined,
        type_2: undefined,
        profile: a.profile,
        memberSince: a.date,
        status: a.status,
        table: "administrator",
      },
    });
  } catch (err) {
    console.error("GET /api/account/profile error:", err);
    return j({ ok: false, error: "Failed to load profile" }, 500);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const json = await req.json();
    const parsed = profileUpdateSchema.safeParse(json);
    if (!parsed.success) {
      return j(
        { ok: false, error: "Invalid data", details: parsed.error.flatten() },
        400
      );
    }

    const {
      userId,
      salutation,
      name,
      email,
      mobile,
      telephone,
      company,
      country,
      department,
      designation,
      address,
      zip,
      scale,
      prodexp,
      profile, // <- IMPORTANT
    } = parsed.data;

    // Is this a regular user?
    const u = await prisma.users.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (u) {
      // enforce unique email across users (not admins)
      const clash = await prisma.users.findFirst({
        where: { email, NOT: { id: userId } },
        select: { id: true },
      });
      if (clash)
        return j({ ok: false, error: "Email is already in use." }, 409);

      // build update payload *only* with defined fields
      const data: any = {
        salutation: salutation ?? null,
        full_name: name,
        email,
        mobile: mobile ?? "",
        telephone: telephone ?? "",
        company: company ?? "",
        country: country ?? "",
        department: department ?? "",
        designation: designation ?? "",
        address: address ?? "",
        zip: zip ?? "",
        scale: scale ?? "",
        prodexp: prodexp ?? "",
      };

      // 🚩 KEY: write profile if provided (allow empty string to intentionally clear)
      if (profile !== undefined) data.profile = profile;

      const updated = await prisma.users.update({
        where: { id: userId },
        data,
        select: {
          id: true,
          salutation: true,
          full_name: true,
          email: true,
          mobile: true,
          telephone: true,
          company: true,
          country: true,
          department: true,
          designation: true,
          address: true,
          zip: true,
          scale: true,
          prodexp: true,
          profile: true,
        },
      });

      return j({ ok: true, data: updated });
    }

    // Else: administrator (different columns)
    const admin = await prisma.administrator.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        salutation: true,
        first_name: true,
        last_name: true,
        mobile: true,
        country: true,
        profile: true,
        status: true,
      },
    });
    if (!admin) return j({ ok: false, error: "User not found" }, 404);

    const clashAdmin = await prisma.administrator.findFirst({
      where: { email, NOT: { id: userId } },
      select: { id: true },
    });
    if (clashAdmin)
      return j({ ok: false, error: "Email is already in use." }, 409);

    const { first_name, last_name } = splitName(name);

    const adminData: any = {
      // admin.salutation is non-nullable in many schemas; keep old if new comes null
      ...(salutation !== undefined
        ? { salutation: salutation ?? admin.salutation }
        : {}),
      first_name,
      last_name,
      email,
    };
    if (mobile !== undefined && mobile !== null) adminData.mobile = mobile;
    if (country !== undefined && country !== null) adminData.country = country;
    if (profile !== undefined) adminData.profile = profile ?? admin.profile; // allow explicit clear if you want

    const updatedAdmin = await prisma.administrator.update({
      where: { id: userId },
      data: adminData,
      select: {
        id: true,
        salutation: true,
        first_name: true,
        last_name: true,
        email: true,
        mobile: true,
        country: true,
        profile: true,
      },
    });

    return j({
      ok: true,
      data: {
        id: updatedAdmin.id,
        salutation: updatedAdmin.salutation,
        full_name: [updatedAdmin.first_name, updatedAdmin.last_name]
          .filter(Boolean)
          .join(" "),
        email: updatedAdmin.email,
        mobile: updatedAdmin.mobile,
        country: updatedAdmin.country,
        profile: updatedAdmin.profile,
      },
    });
  } catch (err) {
    console.error("PATCH /api/account/profile error:", err);
    return j({ ok: false, error: "Failed to update profile" }, 500);
  }
}
