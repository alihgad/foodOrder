import { Router, Response } from "express";
import fs from "fs";
import path from "path";
import prisma from "../lib/prisma";
import { authenticate, requireAdmin, AuthRequest } from "../middleware/auth";
import { upload } from "../middleware/upload";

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

      const totalUsers = await prisma.user.count({
        where: { banned: false, isVerified: true, role: "USER" },
      });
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

// User submits payment (instapay with screenshot, or cash)
router.post(
  "/orders/:id/pay",
  authenticate,
  upload.single("screenshot"),
  async (req: AuthRequest, res: Response) => {
    try {
      const order = await prisma.order.findUnique({
        where: { id: req.params.id as string },
      });
      if (!order || order.userId !== req.user!.id) {
        res.status(404).json({ error: "Order not found" });
        return;
      }

      const { method, amount } = req.body;
      if (!method || !["INSTAPAY", "CASH"].includes(method)) {
        res.status(400).json({ error: "method must be INSTAPAY or CASH" });
        return;
      }

      const data: Record<string, unknown> = {
        paymentMethod: method,
        paymentStatus: "PENDING",
        paidAmount: amount ? parseFloat(amount) : null,
      };

      let oldScreenshot: string | null | undefined;
      if (method === "INSTAPAY" && req.file) {
        data.paymentScreenshot = `/uploads/${req.file.filename}`;
        oldScreenshot = order.paymentScreenshot;
      }

      const updated = await prisma.order.update({
        where: { id: order.id },
        data,
        include: { user: { select: { id: true, name: true } } },
      });

      if (oldScreenshot) {
        fs.unlink(path.join(__dirname, "../..", oldScreenshot.replace(/^\//, "")), () => {});
      }

      res.json({ order: updated });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to submit payment" });
    }
  }
);

// Admin confirms/updates payment
router.put(
  "/orders/:id/payment",
  authenticate,
  requireAdmin,
  async (req: AuthRequest, res: Response) => {
    try {
      const { status, paidAmount } = req.body;
      if (!status || !["PAID", "UNPAID"].includes(status)) {
        res.status(400).json({ error: "status must be PAID or UNPAID" });
        return;
      }

      const data: Record<string, unknown> = { paymentStatus: status };
      if (paidAmount !== undefined) data.paidAmount = parseFloat(paidAmount);
      if (req.body.paymentMethod) data.paymentMethod = req.body.paymentMethod;

      const order = await prisma.order.update({
        where: { id: req.params.id as string },
        data,
        include: {
          user: { select: { id: true, name: true, photo: true } },
          items: { include: { menuItem: true } },
        },
      });

      res.json({ order });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to update payment" });
    }
  }
);

export default router;
