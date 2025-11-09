// app/api/events/uploads/image/route.ts
import { randomUUID } from "crypto";
import { promises as fs } from "fs";
import { NextResponse } from "next/server";
import path from "path";

export const runtime = "nodejs"; // we need fs

// Optional: cap uploads (in MB)
const MAX_BYTES = 8 * 1024 * 1024; // 8MB
const ALLOWED_MIME = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/svg+xml",
]);

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const file = form.get("file");

    if (!file || !(file instanceof Blob)) {
      return NextResponse.json(
        { ok: false, error: "No file uploaded" },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { ok: false, error: "File too large" },
        { status: 413 }
      );
    }

    const mime = file.type || "application/octet-stream";
    if (!ALLOWED_MIME.has(mime)) {
      return NextResponse.json(
        { ok: false, error: `Unsupported type: ${mime}` },
        { status: 415 }
      );
    }

    // Figure out extension from mime
    const ext =
      mime === "image/png"
        ? ".png"
        : mime === "image/jpeg"
          ? ".jpg"
          : mime === "image/webp"
            ? ".webp"
            : mime === "image/gif"
              ? ".gif"
              : mime === "image/svg+xml"
                ? ".svg"
                : "";

    const id = randomUUID();
    const fileName = `${id}${ext}`;

    // Save under public/uploads/events
    const publicDir = path.join(process.cwd(), "public");
    const outDir = path.join(publicDir, "uploads", "events");
    await fs.mkdir(outDir, { recursive: true });

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const outPath = path.join(outDir, fileName);
    await fs.writeFile(outPath, buffer);

    // Return a public URL (relative path is fine for Next static)
    const url = `/uploads/events/${fileName}`;
    return NextResponse.json({ ok: true, url }, { status: 201 });
  } catch (err: any) {
    console.error("[POST /api/events/uploads/image] error:", err);
    return NextResponse.json(
      { ok: false, error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
