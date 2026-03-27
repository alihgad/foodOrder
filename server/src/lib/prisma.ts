import { PrismaClient } from "@prisma/client";

const prismaLogConfig =
  process.env.PRISMA_LOG_QUERIES === "true"
    ? [
        { emit: "event" as const, level: "query" as const },
        { emit: "stdout" as const, level: "warn" as const },
        { emit: "stdout" as const, level: "error" as const },
      ]
    : [{ emit: "stdout" as const, level: "error" as const }];

const prisma = new PrismaClient({
  datasourceUrl: process.env.DATABASE_URL,
  log: prismaLogConfig,
});

if (process.env.PRISMA_LOG_QUERIES === "true") {
  prisma.$on("query", (event) => {
    const duration = Number(event.duration);
    if (duration >= Number(process.env.PRISMA_SLOW_QUERY_MS || 300)) {
      console.warn(
        `[prisma:slow] ${duration}ms ${event.query.replace(/\s+/g, " ").trim()}`
      );
    }
  });
}

export default prisma;
