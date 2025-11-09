// Prevents "already 10 Prisma Clients are actively running" in dev
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    // log: ['query'], // uncomment if you want to see SQL in the console
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
