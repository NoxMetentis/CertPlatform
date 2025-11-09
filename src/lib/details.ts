// src/lib/details.ts
import { prisma } from "@/lib/prisma";

export async function ensureCertificateDetail(certId: number) {
  return prisma.certificate_details.upsert({
    where: { cert_id: certId },
    create: { cert_id: certId },
    update: {},
  });
}

export async function setCertificateLogo(certId: number, logoUrl: string) {
  return prisma.certificate_details.upsert({
    where: { cert_id: certId },
    create: { cert_id: certId, certificate_logo: logoUrl },
    update: { certificate_logo: logoUrl },
  });
}
