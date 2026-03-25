import { Router, Response } from "express";
import prisma from "../lib/prisma";
import { authenticate, requireAdmin, AuthRequest } from "../middleware/auth";

const router = Router();

router.post(
  "/sessions/:sessionId/orders",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const { items, notes } = req.body;
      if (!items || !Array.isArray(items) || items.length === 0) {
        res.status(400).json({ error: "At least one item is required" });
        return;
      }

      const session = await prisma.foodSession.findUnique({
        where: { id: req.params.sessionId as string },
      });
      if (!session || session.status === "CLOSED") {
        res.status(400).json({ error: "Session not found or closed" });
        return;
      }

      const existing = await prisma.order.findUnique({
        where: {
          sessionId_userId: {
            sessionId: req.params.sessionId as string,
            userId: req.user!.id,
          },
        },
      });

      if (existing) {
        await prisma.orderItem.deleteMany({ where: { orderId: existing.id } });
        const order = await prisma.order.update({
          where: { id: existing.id },
          data: {
            notes: notes || null,
            items: {
              create: items.map(
                (item: { menuItemId: string; quantity?: number; notes?: string }) => ({
                  menuItemId: item.menuItemId,
                  quantity: item.quantity || 1,
                  notes: item.notes || null,
                })
              ),
            },
          },
          include: { items: { include: { menuItem: true } } },
        });
        res.json({ order });
      } else {
        const order = await prisma.order.create({
          data: {
            sessionId: req.params.sessionId as string,
            userId: req.user!.id,
            notes: notes || null,
            items: {
              create: items.map(
                (item: { menuItemId: string; quantity?: number; notes?: string }) => ({
                  menuItemId: item.menuItemId,
                  quantity: item.quantity || 1,
                  notes: item.notes || null,
                })
              ),
            },
          },
          include: { items: { include: { menuItem: true } } },
        });
        res.status(201).json({ order });
      }
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to place order" });
    }
  }
);

router.get(
  "/sessions/:sessionId/orders",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const sessionId = req.params.sessionId as string;
      const orders = await prisma.order.findMany({
        where: req.user!.role === "ADMIN"
          ? { sessionId }
          : { sessionId, userId: req.user!.id },
        include: {
          user: { select: { id: true, name: true, photo: true } },
          items: { include: { menuItem: true } },
        },
        orderBy: { createdAt: "desc" },
      });

      res.json({ orders });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to fetch orders" });
    }
  }
);

router.get(
  "/sessions/:sessionId/summary",
  authenticate,
  requireAdmin,
  async (req: AuthRequest, res: Response) => {
    try {
      const sessionId = req.params.sessionId as string;
      const orders = await prisma.order.findMany({
        where: { sessionId },
        include: {
          user: { select: { id: true, name: true, photo: true } },
          items: { include: { menuItem: true } },
        },
      });

      const totalUsers = await prisma.user.count();
      const orderedUsers = orders.length;

      const itemCounts: Record<string, { name: string; count: number; price: number }> = {};
      let totalCost = 0;

      for (const order of orders) {
        for (const item of order.items) {
          const key = item.menuItemId;
          if (!itemCounts[key]) {
            itemCounts[key] = {
              name: item.menuItem.name,
              count: 0,
              price: item.menuItem.price || 0,
            };
          }
          itemCounts[key].count += item.quantity;
          totalCost += (item.menuItem.price || 0) * item.quantity;
        }
      }

      res.json({
        summary: {
          totalUsers,
          orderedUsers,
          pendingUsers: totalUsers - orderedUsers,
          totalCost,
          itemBreakdown: Object.values(itemCounts).sort((a, b) => b.count - a.count),
          orders,
        },
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to fetch summary" });
    }
  }
);

export default router;
