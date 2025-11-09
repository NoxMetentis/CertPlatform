// src/lib/mailer.ts
import nodemailer, { Transporter } from "nodemailer";

function mustEnv(key: string): string {
  const v = process.env[key];
  if (!v) throw new Error(`Missing env ${key}`);
  return v;
}

// Keep a single transporter instance across hot reloads in dev
let _transporter: Transporter | null = null;

function getTransporter(): Transporter {
  if (_transporter) return _transporter;

  const host = mustEnv("EMAIL_HOST");
  const port = Number(mustEnv("EMAIL_PORT")); // 465 SMTPS, 587 STARTTLS
  const user = mustEnv("EMAIL_USER");
  const pass = mustEnv("EMAIL_PASS");
  const secure = port === 465;

  _transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });

  return _transporter;
}

export type SendMailInput = {
  to: string | string[];
  subject: string;
  html: string;
  /**
   * Optional plain-text version.
   * If omitted, we’ll strip tags from html as a basic fallback.
   */
  text?: string;
  /**
   * Optional friendly from header. Defaults to:
   *   "IPv6 Education Certification <EMAIL_USER>"
   */
  from?: string;
  /**
   * Optional reply-to header (e.g. "Admin <admin@…>").
   */
  replyTo?: string;
  cc?: string | string[];
  bcc?: string | string[];
  attachments?: Array<{
    filename: string;
    content?: string | Buffer;
    path?: string; // file path or URL
    contentType?: string;
  }>;
};

function stripHtmlToText(html: string) {
  // very basic fallback: remove tags & decode <br> to newlines
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .trim();
}

/**
 * Unified email sender used by API routes.
 * Throws on failure so callers can handle and return 500.
 */
export async function sendMail(input: SendMailInput) {
  const transporter = getTransporter();
  const fromDefault = `IPv6 Education Certification <${mustEnv("EMAIL_USER")}>`;

  const info = await transporter.sendMail({
    from: input.from || fromDefault,
    to: input.to,
    subject: input.subject,
    html: input.html,
    text: input.text ?? stripHtmlToText(input.html),
    replyTo: input.replyTo,
    cc: input.cc,
    bcc: input.bcc,
    attachments: input.attachments,
  });

  // Useful in server logs:
  // console.log("sendMail messageId:", info.messageId);
  return info;
}

/** Small helper if you want consistent branded headings */
export function wrapHtml(bodyHtml: string) {
  return `
<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;line-height:1.6;">
  ${bodyHtml}
  <hr style="margin:16px 0;border:none;border-top:1px solid #e2e8f0;">
  <div style="color:#64748b;font-size:12px">
    IPv6 Education Certification Logo Program
  </div>
</div>`;
}
