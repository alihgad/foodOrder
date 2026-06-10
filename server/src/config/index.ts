import dotenv from "dotenv";
import path from "path";

// Works whether CWD is repo root (dev) or server/ (prod)
dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dotenv.config({ path: path.resolve(process.cwd(), ".env") });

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

function parseClientUrls(value: string | undefined): string[] {
  return (value || "http://localhost:8000,http://localhost:3000")
    .split(",")
    .map((url) => url.trim().replace(/^['"]|['"]$/g, ""))
    .filter(Boolean);
}

function isLocalDevOrigin(origin: string): boolean {
  try {
    const { hostname } = new URL(origin);    
    return hostname === "localhost" || hostname === "127.0.0.1";
  } catch {
    return false;
  }
}

function isAllowedOrigin(
  origin: string | undefined,
  allowedOrigins: string[],
  allowLocalDevOrigins: boolean
): boolean {
  if (!origin) return true;
  if (allowLocalDevOrigins && isLocalDevOrigin(origin)) return true;
  return allowedOrigins.includes(origin);
}

const clientUrls = parseClientUrls(process.env.CLIENT_URL);

if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
  console.warn("Warning: SMTP_USER or SMTP_PASS not set — email sending will fail");
}

export const config = {
  nodeEnv,
  isProduction,
  port: parsePort(process.env.PORT, 8001),
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  clientUrls,
  isAllowedOrigin: (origin: string | undefined) =>
    isAllowedOrigin(origin, clientUrls, !isProduction),
  uploadsDir: process.env.UPLOADS_DIR || "uploads",
  firebase: {
    projectId: process.env.FIREBASE_PROJECT_ID || "",
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL || "",
    privateKey: (process.env.FIREBASE_PRIVATE_KEY || "").replace(/\\n/g, "\n"),
  },
  smtp: {
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: parsePort(process.env.SMTP_PORT, 587),
    secure: process.env.SMTP_SECURE === "true",
    user: process.env.SMTP_USER || "",
    pass: process.env.SMTP_PASS || "",
    from: process.env.SMTP_FROM || "FoodOrder <noreply@foodorder.com>",
  },
};
