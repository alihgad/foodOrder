import { Router, Response } from "express";
import fs from "fs";
import path from "path";
import prisma from "../lib/prisma";
import { authenticate, requireAdmin, AuthRequest } from "../middleware/auth";
import { upload } from "../middleware/upload";
import { sendPushToUser } from "../lib/pushNotification";

const router = Router();

function normalizeOrderItems(items: unknown) {
  if (!Array.isArray(items) || items.length === 0) {
    return { error: "At least one item is required" as const };
  }

  const normalized = [];
  for (const item of items) {
    const entry = item as { menuItemId?: string; quantity?: number; notes?: string };
    const quantity = entry.quantity ?? 1;
    if (!entry.menuItemId || typeof entry.menuItemId !== "string") {
      return { error: "Each item must include a valid menuItemId" as const };
    }
    if (!Number.isInteger(quantity) || quantity < 1) {
      return { error: "Each item quantity must be a positive integer" as const };
    }

    normalized.push({
      menuItemId: entry.menuItemId,
      quantity,
      notes: entry.notes || null,
    });
  }

  return { items: normalized };
}

router.post(
  "/sessions/:sessionId/orders",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const { items, notes } = req.body;
      const normalized = normalizeOrderItems(items);
      if ("error" in normalized) {
        res.status(400).json({ error: normalized.error });
        return;
      }

      const session = await prisma.foodSession.findUnique({
        where: { id: req.params.sessionId as string },
      });
      if (!session || session.status === "CLOSED" || !session.menuGroupId) {
        res.status(400).json({ error: "Session not found or closed" });
        return;
      }

      const menuItems = await prisma.menuItem.findMany({
        where: {
          groupId: session.menuGroupId,
          id: { in: normalized.items.map((item) => item.menuItemId) },
        },
        select: { id: true },
      });
      const validItemIds = new Set(menuItems.map((item) => item.id));
      if (normalized.items.some((item) => !validItemIds.has(item.menuItemId))) {
        res.status(400).json({ error: "One or more items do not belong to this session menu" });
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
              create: normalized.items,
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
              create: normalized.items,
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
      const [orders, totalUsers, groupedItems] = await Promise.all([
        prisma.order.findMany({
          where: { sessionId },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            sessionId: true,
            userId: true,
            notes: true,
            paymentStatus: true,
            paymentMethod: true,
            paidAmount: true,
            paymentScreenshot: true,
            createdAt: true,
            updatedAt: true,
            user: { select: { id: true, name: true, photo: true } },
            items: {
              select: {
                id: true,
                orderId: true,
                menuItemId: true,
                quantity: true,
                notes: true,
                menuItem: {
                  select: {
                    id: true,
                    groupId: true,
                    name: true,
                    description: true,
                    price: true,
                    category: true,
                    image: true,
                  },
                },
              },
            },
          },
        }),
        prisma.user.count({
          where: { banned: false, isVerified: true, role: "USER" },
        }),
        prisma.orderItem.groupBy({
          by: ["menuItemId"],
          where: { order: { sessionId } },
          _sum: { quantity: true },
        }),
      ]);
      const orderedUsers = orders.length;

      const menuItemDetails = groupedItems.length
        ? await prisma.menuItem.findMany({
            where: { id: { in: groupedItems.map((item) => item.menuItemId) } },
            select: { id: true, name: true, price: true },
          })
        : [];

      const menuItemById = new Map(
        menuItemDetails.map((item) => [
          item.id,
          { name: item.name, price: item.price || 0 },
        ])
      );

      const itemBreakdown = groupedItems
        .map((item) => {
          const menuItem = menuItemById.get(item.menuItemId);
          return {
            name: menuItem?.name || "Unknown item",
            count: item._sum.quantity || 0,
            price: menuItem?.price || 0,
          };
        })
        .sort((a, b) => b.count - a.count);

      const totalCost = itemBreakdown.reduce(
        (sum, item) => sum + item.price * item.count,
        0
      );

      res.json({
        summary: {
          totalUsers,
          orderedUsers,
          pendingUsers: totalUsers - orderedUsers,
          totalCost,
          itemBreakdown,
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

      const title = status === "PAID" ? "Payment Confirmed" : "Payment Update";
      const body = status === "PAID"
        ? "Your payment has been confirmed!"
        : "Your payment status has been updated.";
      await prisma.notification.create({
        data: { userId: order.userId, type: "PAYMENT_STATUS", title, message: body },
      });
      await sendPushToUser(order.userId, { title, body });

      res.json({ order });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to update payment" });
    }
  }
);

// Admin or order owner deletes an order
router.delete(
  "/orders/:id",
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const order = await prisma.order.findUnique({
        where: { id: req.params.id as string },
      });
      if (!order) {
        res.status(404).json({ error: "Order not found" });
        return;
      }

      // Only admin or the order owner can delete
      if (req.user!.role !== "ADMIN" && order.userId !== req.user!.id) {
        res.status(403).json({ error: "Not authorized" });
        return;
      }

      // Delete payment screenshot file if exists
      if (order.paymentScreenshot) {
        fs.unlink(
          path.join(__dirname, "../..", order.paymentScreenshot.replace(/^\//, "")),
          () => {}
        );
      }

      await prisma.orderItem.deleteMany({ where: { orderId: order.id } });
      await prisma.order.delete({ where: { id: order.id } });

      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to delete order" });
    }
  }
);

export default router;
