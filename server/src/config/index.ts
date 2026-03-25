import dotenv from "dotenv";
dotenv.config({
  path: "./server/.env",
});

dotenv.config({
  path: "./.env",
});

const nodeEnv = process.env.NODE_ENV || "development";
const isProduction = nodeEnv === "production";

function requireEnv(name: string, fallback?: string): string {
  const value = process.env[name] || fallback;
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function parsePort(value: string | undefined, fallback: number): number {
  const parsed = parseInt(value || String(fallback), 10);
  return isNaN(parsed) ? fallback : parsed;
}

const jwtSecret = isProduction
  ? requireEnv("JWT_SECRET")
  : (process.env.JWT_SECRET || "dev-secret-change-in-production");


  console.log(process.env );
  

if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
  console.warn("Warning: SMTP_USER or SMTP_PASS not set — email sending will fail");
}

export const config = {
  nodeEnv,
  port: parsePort(process.env.PORT, 8001),
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  clientUrls: (process.env.CLIENT_URL || "http://localhost:8000").split(",").map((u) => u.trim()),
  uploadsDir: process.env.UPLOADS_DIR || "uploads",
  smtp: {
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: parsePort(process.env.SMTP_PORT, 587),
    secure: process.env.SMTP_SECURE === "true",
    user: process.env.SMTP_USER || "",
    pass: process.env.SMTP_PASS || "",
    from: process.env.SMTP_FROM || "FoodOrder <noreply@foodorder.com>",
  },
};
