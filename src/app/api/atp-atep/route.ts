// app/api/atp-atep/route.ts
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

export const runtime = "nodejs";

const PAGE_SIZES = [10, 20, 50, 100] as const;
type PageSize = (typeof PAGE_SIZES)[number];

function humanizePrismaError(e: any) {
  if (e?.code === "P2002" && Array.isArray(e?.meta?.target)) {
    return `Unique constraint failed: ${e.meta.target.join(", ")}`;
  }
  return "Database error";
}

type Joined = {
  id: number;
  user_type: number;
  salutation: string | null;
  username: string;
  full_name: string;
  mobile: string;
  email: string;
  company: string; // from users
  role: string;
  profile: string | null;
  // users fields we still keep:
  country: string;
  department: string;
  designation: string;
  telephone: string | null;
  address: string;
  zip: string | null;
  scale: string | null;
  prodexp: string | null;
  type: number;
  type_2: string;
  status: number; // users.status

  // institutes overlay:
  instituteId: number | null;
  instituteName: string; // institutes.name
  instituteCountry: string; // institutes.country
  instituteScale: string | null; // institutes.scale
  instituteStatus: number | null;
};

function mergeUserWithInstitute(user: any, instMap: Map<number, any>): Joined {
  const inst = instMap.get(user.id) || null;
  return {
    id: user.id,
    user_type: user.user_type,
    salutation: user.salutation,
    username: user.username,
    full_name: user.full_name,
    mobile: user.mobile,
    email: user.email,
    company: user.company,
    role: user.role,
    profile: user.profile,
    country: user.country,
    department: user.department,
    designation: user.designation,
    telephone: user.telephone,
    address: user.address,
    zip: user.zip,
    scale: user.scale,
    prodexp: user.prodexp,
    type: user.type,
    type_2: user.type_2,
    status: user.status,
    instituteId: inst?.id ?? null,
    instituteName: inst?.name ?? user.company,
    instituteCountry: inst?.country ?? user.country,
    instituteScale: inst?.scale ?? user.scale,
    instituteStatus: inst?.status ?? null,
  };
}

/** GET /api/atp-atep — list ATP/ATeP (users.user_type=2) joined with institutes */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();
    const page = Math.max(
      parseInt(searchParams.get("page") || "1", 10) || 1,
      1
    );
    const reqSize = parseInt(searchParams.get("size") || "10", 10) || 10;
    const size: PageSize = (
      PAGE_SIZES.includes(reqSize as PageSize) ? reqSize : 10
    ) as PageSize;
    const statusParam = searchParams.get("status"); // "1" | "0" | null

    const where: any = { user_type: 2 };
    if (statusParam === "0" || statusParam === "1")
      where.status = Number(statusParam);
    if (q) {
      where.OR = [
        { company: { contains: q } },
        { full_name: { contains: q } },
        { username: { contains: q } },
        { email: { contains: q } },
        { country: { contains: q } },
        { department: { contains: q } },
        { designation: { contains: q } },
      ];
    }

    const total = await prisma.users.count({ where });
    const pageCount = Math.max(Math.ceil(total / size), 1);
    const offset = (page - 1) * size;

    const usersRows = await prisma.users.findMany({
      where,
      orderBy: [{ company: "asc" }, { id: "asc" }],
      skip: offset,
      take: size,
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

    const userIds = usersRows.map((u) => u.id);
    const insts = userIds.length
      ? await prisma.institutes.findMany({
          where: { user_id: { in: userIds } },
          select: {
            id: true,
            user_id: true,
            name: true,
            scale: true,
            country: true,
            status: true,
          },
        })
      : [];

    const instMap = new Map(insts.map((i) => [i.user_id, i]));
    const data = usersRows.map((u) => mergeUserWithInstitute(u, instMap));

    return NextResponse.json({
      ok: true,
      data,
      meta: {
        page,
        size,
        total,
        pageCount,
        q,
        status: statusParam,
        pageSizes: PAGE_SIZES,
      },
    });
  } catch (e) {
    console.error("GET /api/atp-atep error:", e);
    return NextResponse.json(
      { ok: false, error: "Failed to load ATP/ATeP list" },
      { status: 500 }
    );
  }
}

/** POST /api/atp-atep — create user(user_type=2) + institutes row (transaction) */
const createSchema = z.object({
  salutation: z.string().trim().max(32).optional().nullable(),
  username: z.string().trim().min(3).max(50),
  password: z.string().min(8),
  full_name: z.string().trim().max(250).optional().default(""),
  mobile: z.string().trim().max(32).optional().default(""),
  email: z.string().email(),
  // company is the display name for the person account, institute.name is the org name
  company: z.string().trim().min(1).max(255), // will also seed institutes.name if not provided
  country: z.string().trim().max(32).optional().default(""),
  department: z.string().trim().max(255).optional().default(""),
  designation: z.string().trim().max(255).optional().default(""),
  telephone: z.string().trim().max(32).optional().nullable(),
  address: z.string().trim().max(2000).optional().default(""),
  zip: z.string().trim().max(32).optional().nullable(),
  role: z.string().trim().max(32).optional().default("atp"),
  scale: z.string().trim().max(32).optional().nullable(),
  prodexp: z.string().trim().max(32).optional().nullable(),
  type: z.number().int().optional().default(0),
  type_2: z.string().trim().max(255).optional().default(""),
  profile: z
    .string()
    .trim()
    .max(200)
    .optional()
    .default("images/profile/dpic.jpg"),
  status: z.number().int().optional().default(1),

  // optional explicit institute props (override)
  instituteName: z.string().trim().max(255).optional(),
  instituteCountry: z.string().trim().max(255).optional(),
  instituteScale: z.string().trim().max(255).optional().nullable(),
  instituteStatus: z.number().int().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const json = await req.json().catch(() => null);
    if (!json || typeof json !== "object") {
      return NextResponse.json(
        { ok: false, error: "Invalid JSON body" },
        { status: 400 }
      );
    }

    const parsed = createSchema.safeParse(json);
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

    const d = parsed.data;
    const pwdHash = await bcrypt.hash(d.password, 10);

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.users.create({
        data: {
          user_type: 2,
          salutation: d.salutation ?? null,
          username: d.username,
          password: pwdHash,
          full_name: d.full_name ?? "",
          mobile: d.mobile ?? "",
          email: d.email,
          company: d.company,
          country: d.country ?? "",
          department: d.department ?? "",
          designation: d.designation ?? "",
          telephone: d.telephone ?? null,
          address: d.address ?? "",
          zip: d.zip ?? null,
          role: d.role || "atp",
          scale: d.scale ?? null,
          prodexp: d.prodexp ?? null,
          email_code: null,
          type: d.type ?? 0,
          type_2: d.type_2 ?? "",
          profile: d.profile || "images/profile/dpic.jpg",
          status: d.status ?? 1,
        },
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

      const institute = await tx.institutes.create({
        data: {
          user_id: user.id,
          name: d.instituteName ?? d.company,
          country: d.instituteCountry ?? d.country ?? "",
          scale: d.instituteScale ?? d.scale ?? null,
          status: d.instituteStatus ?? d.status ?? 1,
        },
      });

      return { user, institute };
    });

    const merged: Joined = {
      ...result.user,
      instituteId: result.institute.id,
      instituteName: result.institute.name,
      instituteCountry: result.institute.country,
      instituteScale: result.institute.scale,
      instituteStatus: result.institute.status,
    };

    return NextResponse.json({ ok: true, user: merged }, { status: 201 });
  } catch (e: any) {
    console.error("POST /api/atp-atep error:", e);
    return NextResponse.json(
      { ok: false, error: humanizePrismaError(e) },
      { status: 400 }
    );
  }
}
