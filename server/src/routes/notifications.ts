import { Router, Response } from "express";
import prisma from "../lib/prisma";
import { authenticate, requireAdmin, AuthRequest } from "../middleware/auth";
import { emitToUser, getActiveSocketCount } from "../lib/socket";
import { sendPushToMany } from "../lib/pushNotification";

const router = Router();

router.get("/", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: req.user!.id },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
      prisma.notification.count({
        where: { userId: req.user!.id, read: false },
      }),
    ]);
    res.json({ notifications, unreadCount });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch notifications" });
  }
});

router.post(
  "/broadcast",
  authenticate,
  requireAdmin,
  async (req: AuthRequest, res: Response) => {
    try {
      const title =
        typeof req.body.title === "string" && req.body.title.trim()
          ? req.body.title.trim()
          : "It's Food Time!";
      const message =
        typeof req.body.message === "string" && req.body.message.trim()
          ? req.body.message.trim()
          : "Time to order food! Check the app for the latest session.";

      const users = await prisma.user.findMany({
        where: {
          id: { not: req.user!.id },
          banned: false,
          isVerified: true,
        },
        select: { id: true },
      });

      if (users.length === 0) {
        res.json({ success: true, notified: 0, liveDelivered: 0, offlineUsers: [] });
        return;
      }

      await prisma.notification.createMany({
        data: users.map((user) => ({
          userId: user.id,
          type: "FOOD_TIME",
          title,
          message,
          sessionId: null,
        })),
      });

      let liveDelivered = 0;
      const offlineUsers: string[] = [];
      for (const user of users) {
        if (getActiveSocketCount(user.id) === 0) {
          offlineUsers.push(user.id);
        }
        liveDelivered += emitToUser(user.id, "notification", {
          type: "FOOD_TIME",
          title,
          message,
          sessionId: null,
        });
      }

      await sendPushToMany(
        users.map((user) => user.id),
        { title, body: message, data: {} }
      );

      res.json({ success: true, notified: users.length, liveDelivered, offlineUsers });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to send broadcast notification" });
    }
  }
);

router.put("/:id/read", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const notification = await prisma.notification.update({
      where: { id: req.params.id as string, userId: req.user!.id },
      data: { read: true },
    });
    res.json({ notification });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to mark as read" });
  }
});

router.put("/read-all", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    await prisma.notification.updateMany({
      where: { userId: req.user!.id, read: false },
      data: { read: true },
    });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to mark all as read" });
  }
});

export default router;
