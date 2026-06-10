import { Router, Response } from "express";
import prisma from "../lib/prisma";
import { authenticate, AuthRequest } from "../middleware/auth";

const router = Router();

// Flutter calls this after login (and on FCM token refresh)
router.post("/register", authenticate, async (req: AuthRequest, res: Response) => {
  const { token, platform } = req.body as { token: string; platform?: string };
  if (!token) {
    res.status(400).json({ error: "token is required" });
    return;
  }
  await prisma.deviceToken.upsert({
    where: { token },
    update: { userId: req.user!.id, platform: platform || "android" },
    create: { userId: req.user!.id, token, platform: platform || "android" },
  });
  res.json({ ok: true });
});

// Flutter calls this on logout
router.delete("/unregister", authenticate, async (req: AuthRequest, res: Response) => {
  const { token } = req.body as { token: string };
  if (!token) {
    res.status(400).json({ error: "token is required" });
    return;
  }
  await prisma.deviceToken.deleteMany({ where: { token, userId: req.user!.id } });
  res.json({ ok: true });
});

export default router;
