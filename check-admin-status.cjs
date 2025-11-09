// If you REMOVED custom output:
const { PrismaClient } = require('@prisma/client');

// If you KEPT custom output, comment the line above and use this instead:
// const { PrismaClient } = require('../src/generated/prisma');

const prisma = new PrismaClient();

(async () => {
  try {
    const sample = await prisma.administrator.findMany({
      take: 5,
      select: { id: true, email: true, status: true },
    });
    console.log(sample);
  } catch (e) {
    console.error(e);
  } finally {
    await prisma.$disconnect();
  }
})();
