import { Router, Response } from "express";
import prisma from "../lib/prisma";
import { authenticate, requireAdmin, AuthRequest } from "../middleware/auth";
import { emitToUser } from "../lib/socket";

const router = Router();

router.post("/", authenticate, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { title, description, menuGroupId } = req.body;
    if (!title) {
      res.status(400).json({ error: "Title is required" });
      return;
    }

    const session = await prisma.foodSession.create({
      data: {
        title,
        description: description || null,
        menuGroupId: menuGroupId || null,
        createdById: req.user!.id,
      },
      include: {
        createdBy: { select: { id: true, name: true } },
        menuGroup: { select: { id: true, name: true } },
      },
    });

    res.status(201).json({ session });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create session" });
  }
});

router.get("/", authenticate, async (_req: AuthRequest, res: Response) => {
  try {
    const sessions = await prisma.foodSession.findMany({
      include: {
        createdBy: { select: { id: true, name: true } },
        menuGroup: { select: { id: true, name: true, _count: { select: { items: true } } } },
        _count: { select: { orders: true, polls: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    res.json({ sessions });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch sessions" });
  }
});

router.get("/:id", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const session = await prisma.foodSession.findUnique({
      where: { id: req.params.id as string },
      include: {
        createdBy: { select: { id: true, name: true } },
        menuGroup: {
          include: {
            items: { orderBy: { category: "asc" } },
          },
        },
        polls: {
          include: {
            options: {
              include: { _count: { select: { votes: true } } },
            },
            votes: { select: { userId: true, optionId: true } },
          },
          orderBy: { createdAt: "desc" },
        },
        orders: {
          include: {
            user: { select: { id: true, name: true, photo: true } },
            items: { include: { menuItem: true } },
          },
        },
        _count: { select: { orders: true } },
      },
    });

    if (!session) {
      res.status(404).json({ error: "Session not found" });
      return;
    }

    res.json({ session });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch session" });
  }
});

router.put("/:id", authenticate, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { title, description, status, menuGroupId } = req.body;
    const data: Record<string, unknown> = {};
    if (title) data.title = title;
    if (description !== undefined) data.description = description;
    if (status) data.status = status;
    if (menuGroupId !== undefined) data.menuGroupId = menuGroupId || null;

    const session = await prisma.foodSession.update({
      where: { id: req.params.id as string },
      data,
      include: {
        createdBy: { select: { id: true, name: true } },
        menuGroup: { select: { id: true, name: true } },
      },
    });

    res.json({ session });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update session" });
  }
});

router.delete("/:id", authenticate, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    await prisma.foodSession.delete({ where: { id: req.params.id as string } });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete session" });
  }
});

router.post("/:id/notify", authenticate, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const session = await prisma.foodSession.findUnique({
      where: { id: req.params.id as string },
    });
    if (!session) {
      res.status(404).json({ error: "Session not found" });
      return;
    }

    const users = await prisma.user.findMany({
      where: { id: { not: req.user!.id } },
      select: { id: true },
    });

    const message = req.body.message || `Time to order food! Session: ${session.title}`;

    const notifData = users.map((u) => ({
      userId: u.id,
      type: "FOOD_TIME",
      title: "It's Food Time!",
      message,
      sessionId: session.id,
    }));

    await prisma.notification.createMany({ data: notifData });

    for (const u of users) {
      emitToUser(u.id, "notification", {
        type: "FOOD_TIME",
        title: "It's Food Time!",
        message,
        sessionId: session.id,
      });
    }

    res.json({ success: true, notified: users.length });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to send notifications" });
  }
});

export default router;
