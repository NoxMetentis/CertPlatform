// app/api/users/route.ts
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const PAGE_SIZES = [10, 20, 50, 100] as const;
type PageSize = (typeof PAGE_SIZES)[number];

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
    const offset = (page - 1) * size;

    // Case-insensitive search across fields
    const where: any = {};
    if (q) {
      where.OR = [
        { full_name: { contains: q } },
        { email: { contains: q } },
        { username: { contains: q } },
        { company: { contains: q } },
        { country: { contains: q } },
      ];
    }

    const total = await prisma.users.count({ where });
    const pageCount = Math.max(Math.ceil(total / size), 1);

    const rows = await prisma.users.findMany({
      where,
      // Alphabetical by name; stable tie-break by id
      orderBy: [{ full_name: "asc" }, { id: "asc" }],
      skip: offset,
      take: size,
      select: {
        id: true,
        user_type: true,
        username: true,
        full_name: true,
        email: true,
        company: true,
        country: true,
        mobile: true,
        role: true,
        profile: true,
        status: true,
        date: true,
        scale: true,
        prodexp: true,
      },
    });

    return NextResponse.json({
      data: rows.map((r) => ({
        ...r,
        date: r.date?.toISOString?.() || null,
      })),
      meta: { page, size, total, pageCount, q, pageSizes: PAGE_SIZES },
    });
  } catch (err) {
    console.error("GET /api/users error:", err);
    return NextResponse.json(
      { error: "Failed to load users." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // Required fields
    const { username, full_name, email, password } = body || {};
    if (!username || !full_name || !email || !password) {
      return NextResponse.json(
        { ok: false, error: "Missing required fields." },
        { status: 400 }
      );
    }
    if (String(password).length < 8) {
      return NextResponse.json(
        { ok: false, error: "Password must be at least 8 characters." },
        { status: 400 }
      );
    }

    // Uniqueness check
    const existing = await prisma.users.findFirst({
      where: { OR: [{ username }, { email }] },
      select: { id: true, username: true, email: true },
    });
    if (existing) {
      return NextResponse.json(
        { ok: false, error: "Username or email already exists." },
        { status: 409 }
      );
    }

    const hashed = await bcrypt.hash(String(password), 10);

    // Create
    const newRow = await prisma.users.create({
      data: {
        user_type: Number(body.user_type ?? 3),
        salutation: body.salutation ?? null,
        username,
        password: hashed,
        full_name,
        mobile: body.mobile ?? "",
        email,
        company: body.company ?? "",
        country: body.country ?? "",
        department: body.department ?? "",
        designation: body.designation ?? "",
        telephone: body.telephone ?? null,
        address: body.address ?? "",
        zip: body.zip ?? null,
        role: body.role ?? "user",
        scale: body.scale ?? null,
        prodexp: body.prodexp ?? null,
        email_code: body.email_code ?? null,
        type: Number(body.type ?? 0),
        type_2: body.type_2 ?? "",
        profile: body.profile ?? "images/profile/dpic.jpg",
        status: Number(body.status ?? 1),
      },
      select: {
        id: true,
        username: true,
        full_name: true,
        email: true,
        role: true,
        status: true,
        date: true,
        scale: true,
        prodexp: true,
      },
    });

    return NextResponse.json({
      ok: true,
      user: { ...newRow, date: newRow.date?.toISOString?.() || null },
    });
  } catch (err) {
    console.error("POST /api/users error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to create user." },
      { status: 500 }
    );
  }
}
