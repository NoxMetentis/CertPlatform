// app/api/documents/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import fs from "fs/promises";
import path from "path";

export const runtime = "nodejs";

const PAGE_SIZES = [10, 20, 50, 100] as const;
type PageSize = (typeof PAGE_SIZES)[number];

const MAX_BYTES = 50 * 1024 * 1024; // 50 MB

function sanitizeFileName(name: string) {
  const base = name.trim().replace(/\s+/g, "-");
  return base.replace(/[^a-zA-Z0-9._-]/g, "");
}

// allow nested subfolders like "certs/2025", but restrict characters
function sanitizeSubpath(raw?: string | null) {
  const s = (raw || "").trim().replace(/\\/g, "/");
  // keep letters/numbers, slash, dash, underscore; collapse duplicate slashes; drop leading/trailing slashes
  const cleaned = s.replace(/[^a-zA-Z0-9/_-]/g, "").replace(/\/+/g, "/").replace(/^\/|\/$/g, "");
  // prevent directory traversal
  if (cleaned.includes("..")) return "";
  return cleaned;
}

function asRelativePublic(p?: string | null) {
  const s = p ?? "";
  return s.startsWith("/") ? s.slice(1) : s;
}

async function ensureDir(p: string) {
  await fs.mkdir(p, { recursive: true });
}

async function safeUnlink(absPath: string) {
  try {
    await fs.unlink(absPath);
  } catch (e: any) {
    if (e?.code !== "ENOENT") throw e;
  }
}

function userBaseDir(userId: number) {
  return path.join(process.cwd(), "public", "documents", String(userId));
}

function resolvedUserPath(userId: number, subpath: string) {
  const baseDir = userBaseDir(userId);
  const finalDir = subpath ? path.join(baseDir, subpath) : baseDir;
  return { baseDir, finalDir };
}

// GET /api/documents?userId=123&q=...&page=1&size=10
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    const userId = Number(searchParams.get("userId") || 0);
    if (!userId) {
      return NextResponse.json({ error: "Missing userId" }, { status: 400 });
    }

    const q = (searchParams.get("q") || "").trim();
    const page = Math.max(parseInt(searchParams.get("page") || "1", 10) || 1, 1);
    const reqSize = parseInt(searchParams.get("size") || "10", 10) || 10;
    const size: PageSize = (PAGE_SIZES.includes(reqSize as PageSize) ? reqSize : 10) as PageSize;

    const where: any = { user_id: userId };
    if (q) {
      where.OR = [{ cert_name: { contains: q } }, { file: { contains: q } }];
    }

    const total = await prisma.user_docs.count({ where });
    const pageCount = Math.max(Math.ceil(total / size), 1);
    const offset = (page - 1) * size;

    const rows = await prisma.user_docs.findMany({
      where,
      orderBy: { id: "desc" },
      skip: offset,
      take: size,
      select: {
        id: true,
        cert_name: true,
        file: true,
        validity_date: true,
      },
    });

    const data = rows.map((r) => {
      const rel = r.file ? asRelativePublic(r.file) : "";
      return {
        id: r.id,
        name: r.cert_name || path.basename(rel || ""),
        url: `/${rel}`, // public file
        validityDate: r.validity_date ?? null,
      };
    });

    return NextResponse.json({
      data,
      meta: { page, size, total, pageCount, q, pageSizes: PAGE_SIZES },
    });
  } catch (err) {
    console.error("GET /api/documents error:", err);
    return NextResponse.json({ error: "Failed to load documents." }, { status: 500 });
  }
}

// POST multipart/form-data: file (pdf), userId, name (display name), subpath? (e.g., "certs/2025")
export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const file = form.get("file") as File | null;
    const userIdRaw = form.get("userId");
    const nameRaw = form.get("name");
    const subpathRaw = form.get("subpath");

    const userId = Number(userIdRaw);
    const displayName = String(nameRaw || "").trim();
    const subpath = sanitizeSubpath(String(subpathRaw || ""));

    if (!userId) {
      return NextResponse.json({ ok: false, error: "Missing userId" }, { status: 400 });
    }
    if (!file) {
      return NextResponse.json({ ok: false, error: "Missing file" }, { status: 400 });
    }
    if (!displayName) {
      return NextResponse.json({ ok: false, error: "Missing name" }, { status: 400 });
    }

    const size = file.size ?? 0;
    if (size > MAX_BYTES) {
      return NextResponse.json({ ok: false, error: "File too large (max 50 MB)." }, { status: 413 });
    }

    // Validate type: PDF only
    const isPdfByMime = file.type === "application/pdf";
    const isPdfByName = file.name.toLowerCase().endsWith(".pdf");
    if (!isPdfByMime && !isPdfByName) {
      return NextResponse.json({ ok: false, error: "Only PDF files are allowed." }, { status: 400 });
    }

    const { finalDir } = resolvedUserPath(userId, subpath);
    await ensureDir(finalDir);

    const safeBase = sanitizeFileName(file.name || "document.pdf");
    const ts = new Date().toISOString().replace(/[:.]/g, "-");
    const finalName = `${ts}-${safeBase}`;
    const diskPath = path.join(finalDir, finalName);

    const bytes = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(diskPath, bytes);

    const relPublic = path
      .join("documents", String(userId), subpath ? subpath : "", finalName)
      .replace(/\\/g, "/")
      .replace(/\/+/g, "/");

    const row = await prisma.user_docs.create({
      data: {
        user_id: userId,
        cert_name: displayName,
        file: relPublic,
      },
      select: { id: true, cert_name: true, file: true, validity_date: true },
    });

    return NextResponse.json({
      ok: true,
      doc: {
        id: row.id,
        name: row.cert_name,
        url: `/${asRelativePublic(row.file)}`,
        validityDate: row.validity_date ?? null,
      },
    });
  } catch (err) {
    console.error("POST /api/documents error:", err);
    return NextResponse.json({ ok: false, error: "Upload failed." }, { status: 500 });
  }
}

/**
 * PATCH (update):
 * multipart/form-data with:
 * - userId (required), id (required)
 * - name? (new display name)
 * - subpath? (move to another subfolder)
 * - file? (new PDF to replace current; deletes old file after write)
 */
export async function PATCH(req: NextRequest) {
  try {
    const form = await req.formData();
    const userId = Number(form.get("userId") || 0);
    const id = Number(form.get("id") || 0);
    const nameRaw = form.get("name");
    const subpathRaw = form.get("subpath");
    const file = form.get("file") as File | null;

    if (!userId || !id) {
      return NextResponse.json({ ok: false, error: "Missing userId or id" }, { status: 400 });
    }

    const row = await prisma.user_docs.findFirst({
      where: { id, user_id: userId },
      select: { id: true, file: true, cert_name: true, validity_date: true },
    });
    if (!row || !row.file) {
      return NextResponse.json({ ok: false, error: "Document not found" }, { status: 404 });
    }

    const oldRel = asRelativePublic(row.file);
    const oldAbs = path.join(process.cwd(), "public", oldRel);

    let newRel = oldRel;

    // Normalize incoming values safely
    const nameFromForm = nameRaw != null ? String(nameRaw) : null;
    let newName: string = (nameFromForm ?? row.cert_name ?? "").toString();
    const newSubpath = sanitizeSubpath(String(subpathRaw || ""));

    // If a new file is provided, validate and write it, then delete old file
    if (file) {
      const size = file.size ?? 0;
      if (size > MAX_BYTES) {
        return NextResponse.json({ ok: false, error: "File too large (max 50 MB)." }, { status: 413 });
      }
      const isPdfByMime = file.type === "application/pdf";
      const isPdfByName = file.name.toLowerCase().endsWith(".pdf");
      if (!isPdfByMime && !isPdfByName) {
        return NextResponse.json({ ok: false, error: "Only PDF files are allowed." }, { status: 400 });
      }

      const { finalDir } = resolvedUserPath(userId, newSubpath);
      await ensureDir(finalDir);

      const safeBase = sanitizeFileName(file.name || "document.pdf");
      const ts = new Date().toISOString().replace(/[:.]/g, "-");
      const finalName = `${ts}-${safeBase}`;
      const newAbs = path.join(finalDir, finalName);
      const bytes = Buffer.from(await file.arrayBuffer());
      await fs.writeFile(newAbs, bytes);

      // Build new relative path
      newRel = path
        .join("documents", String(userId), newSubpath ? newSubpath : "", finalName)
        .replace(/\\/g, "/")
        .replace(/\/+/g, "/");

      // remove old file
      await safeUnlink(oldAbs);
    } else if (newSubpath) {
      // Move the existing file to the new subpath (no new file)
      const { finalDir } = resolvedUserPath(userId, newSubpath);
      await ensureDir(finalDir);
      const oldBaseName = path.basename(oldRel);
      const newAbs = path.join(finalDir, oldBaseName);
      await fs.rename(oldAbs, newAbs);
      newRel = path
        .join("documents", String(userId), newSubpath, oldBaseName)
        .replace(/\\/g, "/")
        .replace(/\/+/g, "/");
    }

    // Always produce a safe, non-empty display name
    const finalDisplayName =
      newName.trim() || row.cert_name || path.basename(asRelativePublic(newRel));

    const updated = await prisma.user_docs.update({
      where: { id },
      data: {
        cert_name: finalDisplayName,
        file: newRel,
      },
      select: { id: true, cert_name: true, file: true, validity_date: true },
    });

    const cacheBust = `?t=${Date.now()}`;
    return NextResponse.json({
      ok: true,
      doc: {
        id: updated.id,
        name: updated.cert_name,
        url: `/${asRelativePublic(updated.file)}${cacheBust}`,
        validityDate: updated.validity_date ?? null,
      },
    });
  } catch (err) {
    console.error("PATCH /api/documents (update) error:", err);
    return NextResponse.json({ ok: false, error: "Update failed." }, { status: 500 });
  }
}

/**
 * DELETE: /api/documents?id=123&userId=456
 */
export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = Number(searchParams.get("id") || 0);
    const userId = Number(searchParams.get("userId") || 0);

    if (!id || !userId) {
      return NextResponse.json({ ok: false, error: "Missing id or userId" }, { status: 400 });
    }

    const row = await prisma.user_docs.findFirst({
      where: { id, user_id: userId },
      select: { id: true, file: true },
    });
    if (!row) {
      return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
    }

    if (row.file) {
      const rel = asRelativePublic(row.file);
      const abs = path.join(process.cwd(), "public", rel);
      await safeUnlink(abs);
    }

    await prisma.user_docs.delete({ where: { id } });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/documents error:", err);
    return NextResponse.json({ ok: false, error: "Delete failed." }, { status: 500 });
  }
}
