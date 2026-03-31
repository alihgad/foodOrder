import { Router, Response } from "express";
import prisma from "../lib/prisma";
import { authenticate, requireAdmin, AuthRequest } from "../middleware/auth";
import { emitToUser, getActiveSocketCount } from "../lib/socket";
import { sendPushToMany } from "../lib/pushNotification";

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
    const isAdmin = req.user!.role === "ADMIN";
    const session = await prisma.foodSession.findUnique({
      where: { id: req.params.id as string },
      include: {
        createdBy: { select: { id: true, name: true } },
        menuGroup: {
          include: {
            items: { orderBy: { category: "asc" } },
            requests: {
              where: isAdmin ? undefined : { userId: req.user!.id },
              include: { user: { select: { id: true, name: true, photo: true } } },
              orderBy: { createdAt: "desc" },
            },
          },
        },
        orders: {
          where: { userId: req.user!.id },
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
    const { title, description, status, menuGroupId, deliveryFee } = req.body;
    const data: Record<string, unknown> = {};
    if (title) data.title = title;
    if (description !== undefined) data.description = description;
    const validStatuses = ["ACTIVE", "ORDERING", "CLOSED"];
    if (status && !validStatuses.includes(status)) {
      res.status(400).json({ error: "Invalid status" });
      return;
    }
    if (status) data.status = status;
    if (menuGroupId !== undefined) data.menuGroupId = menuGroupId || null;
    if (deliveryFee !== undefined) data.deliveryFee = deliveryFee !== null ? parseFloat(deliveryFee) : null;

    const oldSession = await prisma.foodSession.findUnique({ where: { id: req.params.id as string } });

    const session = await prisma.foodSession.update({
      where: { id: req.params.id as string },
      data,
      include: {
        createdBy: { select: { id: true, name: true } },
        menuGroup: { select: { id: true, name: true } },
      },
    });

    // Notify users when delivery fee is set/changed
    if (deliveryFee !== undefined && deliveryFee !== null && oldSession && oldSession.deliveryFee !== parseFloat(deliveryFee)) {
      const users = await prisma.user.findMany({
        where: { id: { not: req.user!.id } },
        select: { id: true },
      });
      const feeAmount = parseFloat(deliveryFee).toFixed(2);
      const notifData = users.map((u: { id: string }) => ({
        userId: u.id,
        type: "DELIVERY_FEE",
        title: "Delivery Fee Added",
        message: `A delivery fee of ${feeAmount} EGP has been added to session: ${session.title}`,
        sessionId: session.id,
      }));
      await prisma.notification.createMany({ data: notifData });
      const userIds = users.map((u: { id: string }) => u.id);
      for (const u of users) {
        emitToUser(u.id, "notification", {
          type: "DELIVERY_FEE",
          title: "Delivery Fee Added",
          message: `A delivery fee of ${feeAmount} EGP has been added to session: ${session.title}`,
          sessionId: session.id,
        });
      }
      await sendPushToMany(userIds, {
        title: "Delivery Fee Added",
        body: `A delivery fee of ${feeAmount} EGP has been added to session: ${session.title}`,
        data: { sessionId: session.id },
      });
    }

    res.json({ session });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update session" });
  }
});

router.delete("/:id", authenticate, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;
    const session = await prisma.foodSession.findUnique({ where: { id } });
    if (!session) {
      res.status(404).json({ error: "Session not found" });
      return;
    }
    if (session.status !== "CLOSED") {
      res.status(400).json({ error: "Only closed sessions can be deleted" });
      return;
    }
    await prisma.foodSession.delete({ where: { id } });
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

    const notifData = users.map((u: { id: string }) => ({
      userId: u.id,
      type: "FOOD_TIME",
      title: "It's Food Time!",
      message,
      sessionId: session.id,
    }));

    await prisma.notification.createMany({ data: notifData });

    let liveDelivered = 0;
    const offlineUsers: string[] = [];
    for (const u of users) {
      if (getActiveSocketCount(u.id) === 0) {
        offlineUsers.push(u.id);
      }
      liveDelivered += emitToUser(u.id, "notification", {
        type: "FOOD_TIME",
        title: "It's Food Time!",
        message,
        sessionId: session.id,
      });
    }

    await sendPushToMany(
      users.map((u: { id: string }) => u.id),
      { title: "It's Food Time!", body: message, data: { sessionId: session.id } }
    );

    res.json({ success: true, notified: users.length, liveDelivered, offlineUsers });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to send notifications" });
  }
});

export default router;
