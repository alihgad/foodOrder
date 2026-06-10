import { Router, Response } from "express";
import fs from "fs";
import path from "path";
import prisma from "../lib/prisma";
import { authenticate, requireAdmin, AuthRequest } from "../middleware/auth";
import { upload } from "../middleware/upload";

const router = Router();

// Get app settings (any authenticated user - they need instapay QR)
router.get("/", authenticate, async (_req: AuthRequest, res: Response) => {
  try {
    let settings = await prisma.appSettings.findUnique({ where: { id: "default" } });
    if (!settings) {
      settings = await prisma.appSettings.create({ data: { id: "default" } });
    }
    res.json({ settings });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch settings" });
  }
});

// Update instapay QR (admin)
router.put(
  "/instapay",
  authenticate,
  requireAdmin,
  upload.single("instapayQr"),
  async (req: AuthRequest, res: Response) => {
    try {
      const data: Record<string, unknown> = {};
      let oldQr: string | null | undefined;
      if (req.file) {
        data.instapayQr = `/uploads/${req.file.filename}`;
        const existing = await prisma.appSettings.findUnique({ where: { id: "default" }, select: { instapayQr: true } });
        oldQr = existing?.instapayQr;
      }

      const settings = await prisma.appSettings.upsert({
        where: { id: "default" },
        update: data,
        create: { id: "default", ...data },
      });

      if (oldQr) {
        fs.unlink(path.join(__dirname, "../..", oldQr.replace(/^\//, "")), () => {});
      }

      res.json({ settings });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to update settings" });
    }
  }
);

export default router;
