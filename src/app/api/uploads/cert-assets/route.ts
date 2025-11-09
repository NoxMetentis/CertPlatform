// app/api/uploads/cert-assets/route.ts
import { NextResponse } from "next/server";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

export const runtime = "nodejs";

const MAX_BYTES = 8 * 1024 * 1024;
const ACCEPTED = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/svg+xml",
]);

function extFor(mime: string, fallback = "png") {
  if (mime === "image/png") return "png";
  if (mime === "image/jpeg") return "jpg";
  if (mime === "image/webp") return "webp";
  if (mime === "image/gif") return "gif";
  if (mime === "image/svg+xml") return "svg";
  return fallback;
}

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const file = form.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { ok: false, error: "file is required" },
        { status: 400 }
      );
    }
    if (!ACCEPTED.has(file.type)) {
      return NextResponse.json(
        { ok: false, error: `Unsupported type: ${file.type}` },
        { status: 415 }
      );
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { ok: false, error: `Max size is ${MAX_BYTES} bytes` },
        { status: 413 }
      );
    }

    const buf = Buffer.from(await file.arrayBuffer());
    const now = new Date();
    const year = String(now.getFullYear());
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const baseDir = path.join(
      process.cwd(),
      "public",
      "uploads",
      "cert-assets",
      year,
      month
    );
    await fs.mkdir(baseDir, { recursive: true });

    const ext = extFor(file.type);
    const rnd = crypto.randomBytes(6).toString("hex");
    const name = `asset-${year}${month}-${rnd}.${ext}`;
    const abs = path.join(baseDir, name);

    await fs.writeFile(abs, buf, { flag: "wx" });

    const url = `/uploads/cert-assets/${year}/${month}/${name}`;
    return NextResponse.json({ ok: true, url });
  } catch (e: any) {
    console.error("POST /api/uploads/cert-assets error:", e);
    return NextResponse.json(
      { ok: false, error: e?.message || "Upload failed" },
      { status: 500 }
    );
  }
}
