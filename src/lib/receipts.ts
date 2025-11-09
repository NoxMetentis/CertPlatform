// lib/receipts.ts
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { promises as fs } from "node:fs";
import path from "node:path";

export async function buildReceiptPdfBytes(args: {
  brand: string;
  orderId: string;
  amount: number;
  currency: string;
  issuedAt: Date;
  applicantName: string;
  applicantEmail?: string;
  provider: string;
  captureId?: string | null;
  voucher?: string | null;
  instituteName?: string;
  instituteCompany?: string | null;
  certLine: string;
}) {
  // (Call the same drawing code as in the API route—or import it)
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595.28, 841.89]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  // ... draw (you can extract the drawing logic from the route into a shared function)
  // For brevity, you can also just call your /api/payments/invoice?orderId=... in backend,
  // but generating here avoids HTTP roundtrip.

  // Minimal “content” if you don't want to duplicate the whole template:
  page.drawText(`${args.brand} — Receipt ${args.orderId}`, { x: 50, y: 780, size: 14, font: bold });
  page.drawText(`Amount: ${args.amount} ${args.currency}`, { x: 50, y: 760, size: 12, font });
  // TODO: replace with the pretty version you liked above.

  return await pdf.save();
}

export async function saveReceiptToDisk(orderId: string, bytes: Uint8Array) {
  const now = new Date();
  const dir = path.join(process.cwd(), "public", "receipts", String(now.getFullYear()), String(now.getMonth() + 1).padStart(2, "0"));
  await fs.mkdir(dir, { recursive: true });
  const filePath = path.join(dir, `receipt-${orderId}.pdf`);
  await fs.writeFile(filePath, Buffer.from(bytes));
  // The public URL that your app can serve:
  const url = `/receipts/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}/receipt-${orderId}.pdf`;
  return { filePath, url };
}
