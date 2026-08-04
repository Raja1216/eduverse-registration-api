import "dotenv/config";

import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../src/generated/prisma/client";

async function main() {
  const adapter = new PrismaMariaDb({
    host: process.env.DATABASE_HOST!,
    port: Number(process.env.DATABASE_PORT ?? 3306),
    user: process.env.DATABASE_USER!,
    password: process.env.DATABASE_PASSWORD!,
    database: process.env.DATABASE_NAME!,

    connectionLimit: 1,
    connectTimeout: 10_000,
    acquireTimeout: 20_000,
    idleTimeout: 300,

    allowPublicKeyRetrieval: true,
  });

  const prisma = new PrismaClient({
    adapter,
    log: ["query", "info", "warn", "error"],
  });

  try {
    const result = await prisma.$queryRaw<
      Array<{
        connected: number;
        databaseName: string;
      }>
    >`
      SELECT
        1 AS connected,
        DATABASE() AS databaseName
    `;

    console.log("Prisma connected successfully:");
    console.log(result);

    const institution = await prisma.institution.findUnique({
      where: {
        id: 11,
      },
      select: {
        id: true,
        name: true,
        status: true,
      },
    });

    console.log("Institution:");
    console.log(institution);
  } catch (error) {
    console.error("Prisma connection failed:");
    console.error(error);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
