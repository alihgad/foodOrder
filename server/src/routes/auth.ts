import { Router, Request, Response } from "express";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";
import prisma from "../lib/prisma";
import { config } from "../config";
import { authenticate, AuthRequest } from "../middleware/auth";
import { upload } from "../middleware/upload";
import { sendVerificationEmail, sendPasswordResetEmail } from "../lib/email";

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many auth attempts. Please try again later." },
});

const authUserSelect = {
  id: true,
  email: true,
  name: true,
  age: true,
  gender: true,
  company: true,
  photo: true,
  role: true,
  banned: true,
  createdAt: true,
} as const;

router.post("/register", authLimiter, upload.single("photo"), async (req: Request, res: Response) => {
  try {
    const { email, password, name, age, gender, company } = req.body;

    if (!email || !password || !name) {
      res.status(400).json({ error: "Email, password, and name are required" });
      return;
    }

    if (password.length < 6) {
      res.status(400).json({ error: "Password must be at least 6 characters" });
      return;
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      res.status(400).json({ error: "Email already registered" });
      return;
    }

    const hashed = await bcrypt.hash(password, 10);
    const photo = req.file ? `/uploads/${req.file.filename}` : null;

    const user = await prisma.user.create({
      data: {
        email,
        password: hashed,
        name,
        age: age ? parseInt(age) : null,
        gender: gender || null,
        company: company || null,
        photo,
      },
    });

    // Generate verification token
    const token = crypto.randomBytes(32).toString("hex");
    await prisma.token.create({
      data: {
        token,
        type: "EMAIL_VERIFICATION",
        userId: user.id,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
      },
    });

    // Send verification email
    try {
      await sendVerificationEmail(email, name, token);
    } catch (emailErr) {
      console.error("Failed to send verification email:", emailErr);
    }

    res.status(201).json({ message: "Account created. Please check your email to verify." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Registration failed" });
  }
});

router.post("/login", authLimiter, async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ error: "Email and password are required" });
      return;
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      res.status(401).json({ error: "Invalid credentials" });
      return;
    }

    if (user.banned) {
      res.status(403).json({ error: "Your account has been suspended" });
      return;
    }

    if (!user.isVerified) {
      res.status(403).json({ error: "Please verify your email before logging in", code: "NOT_VERIFIED" });
      return;
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      res.status(401).json({ error: "Invalid credentials" });
      return;
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      config.jwtSecret,
      { expiresIn: config.jwtExpiresIn as import("jsonwebtoken").SignOptions["expiresIn"] }
    );

    const authUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: authUserSelect,
    });

    res.json({ user: authUser, token });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Login failed" });
  }
});

router.post("/verify-email", async (req: Request, res: Response) => {
  try {
    const { token } = req.body;
    if (!token) {
      res.status(400).json({ error: "Token is required" });
      return;
    }

    const record = await prisma.token.findUnique({
      where: { token },
      include: { user: true },
    });

    if (!record || record.type !== "EMAIL_VERIFICATION") {
      res.status(400).json({ error: "Invalid verification link" });
      return;
    }

    if (record.expiresAt < new Date()) {
      await prisma.token.delete({ where: { id: record.id } });
      res.status(400).json({ error: "Verification link has expired. Please request a new one." });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: record.userId },
        data: { isVerified: true },
      });

      // Clean up all verification tokens for this user only if verification succeeds
      await tx.token.deleteMany({
        where: { userId: record.userId, type: "EMAIL_VERIFICATION" },
      });
    });

    res.json({ message: "Email verified successfully. You can now log in." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Verification failed" });
  }
});

router.post("/resend-verification", authLimiter, async (req: Request, res: Response) => {
  try {
    const { email } = req.body;
    if (!email) {
      res.status(400).json({ error: "Email is required" });
      return;
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      // Don't reveal whether email exists
      res.json({ message: "If that email is registered, a verification link has been sent." });
      return;
    }

    if (user.isVerified) {
      res.status(400).json({ error: "Email is already verified" });
      return;
    }

    // Delete old verification tokens
    await prisma.token.deleteMany({
      where: { userId: user.id, type: "EMAIL_VERIFICATION" },
    });

    const token = crypto.randomBytes(32).toString("hex");
    await prisma.token.create({
      data: {
        token,
        type: "EMAIL_VERIFICATION",
        userId: user.id,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });

    try {
      await sendVerificationEmail(email, user.name, token);
    } catch (emailErr) {
      console.error("Failed to send verification email:", emailErr);
    }

    res.json({ message: "If that email is registered, a verification link has been sent." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to resend verification" });
  }
});

router.post("/forgot-password", authLimiter, async (req: Request, res: Response) => {
  try {
    const { email } = req.body;
    if (!email) {
      res.status(400).json({ error: "Email is required" });
      return;
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      // Don't reveal whether email exists
      res.json({ message: "If that email is registered, a password reset link has been sent." });
      return;
    }

    // Delete old reset tokens
    await prisma.token.deleteMany({
      where: { userId: user.id, type: "PASSWORD_RESET" },
    });

    const token = crypto.randomBytes(32).toString("hex");
    await prisma.token.create({
      data: {
        token,
        type: "PASSWORD_RESET",
        userId: user.id,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
      },
    });

    try {
      await sendPasswordResetEmail(email, user.name, token);
    } catch (emailErr) {
      console.error("Failed to send password reset email:", emailErr);
    }

    res.json({ message: "If that email is registered, a password reset link has been sent." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to send reset email" });
  }
});

router.post("/reset-password", async (req: Request, res: Response) => {
  try {
    const { token, password } = req.body;
    if (!token || !password) {
      res.status(400).json({ error: "Token and new password are required" });
      return;
    }

    if (password.length < 6) {
      res.status(400).json({ error: "Password must be at least 6 characters" });
      return;
    }

    const record = await prisma.token.findUnique({
      where: { token },
      include: { user: true },
    });

    if (!record || record.type !== "PASSWORD_RESET") {
      res.status(400).json({ error: "Invalid or expired reset link" });
      return;
    }

    if (record.expiresAt < new Date()) {
      await prisma.token.delete({ where: { id: record.id } });
      res.status(400).json({ error: "Reset link has expired. Please request a new one." });
      return;
    }

    const hashed = await bcrypt.hash(password, 10);
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: record.userId },
        data: { password: hashed, isVerified: true },
      });

      // Clean up all reset tokens for this user only if the password update succeeds
      await tx.token.deleteMany({
        where: { userId: record.userId, type: "PASSWORD_RESET" },
      });
    });

    res.json({ message: "Password reset successfully. You can now log in." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Password reset failed" });
  }
});

router.get("/me", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: authUserSelect,
    });
    res.json({ user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch user" });
  }
});

export default router;
