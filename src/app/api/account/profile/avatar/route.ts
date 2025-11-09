import { randomUUID } from "crypto";
import { promises as fs } from "fs";
import { NextRequest, NextResponse } from "next/server";
import path from "path";

export const runtime = "nodejs";
const MAX_BYTES = 3 * 1024 * 1024; // 3MB

export async function POST(req: NextRequest) {
  try {
    const ctype = req.headers.get("content-type") || "";
    if (!ctype.includes("multipart/form-data")) {
      return NextResponse.json(
        { ok: false, error: "Expected form-data" },
        { status: 415 }
      );
    }

    const form = await req.formData();
    const userId = Number(form.get("userId") || 0);
    const file = form.get("file");

    if (!userId || !file || !(file instanceof File)) {
      return NextResponse.json(
        { ok: false, error: "Missing file or userId" },
        { status: 400 }
      );
    }
    if (!file.type.startsWith("image/")) {
      return NextResponse.json(
        { ok: false, error: "Only image files allowed" },
        { status: 400 }
      );
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { ok: false, error: "Max file size is 3MB" },
        { status: 413 }
      );
    }

    const arrayBuf = await file.arrayBuffer();
    const buf = Buffer.from(arrayBuf);

    const ext = (() => {
      const m = file.name?.match(/\.[a-zA-Z0-9]+$/);
      return m ? m[0].toLowerCase() : ".jpg";
    })();

    const filename = `${userId}-${randomUUID()}${ext}`;
    const dir = path.join(process.cwd(), "public", "uploads", "avatars");
    await fs.mkdir(dir, { recursive: true });
    const full = path.join(dir, filename);
    await fs.writeFile(full, buf);

    const url = `/uploads/avatars/${filename}`;
    return NextResponse.json({ ok: true, url });
  } catch (e) {
    console.error("avatar upload failed:", e);
    return NextResponse.json(
      { ok: false, error: "Upload failed" },
      { status: 500 }
    );
  }
}
