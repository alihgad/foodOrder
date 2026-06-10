import { Router, Response } from "express";
import fs from "fs";
import path from "path";
import prisma from "../lib/prisma";
import { authenticate, requireAdmin, AuthRequest } from "../middleware/auth";
import { upload } from "../middleware/upload";
import { sendPushToUser } from "../lib/pushNotification";

const router = Router();

// List all groups (any authenticated user)
router.get("/", authenticate, async (_req: AuthRequest, res: Response) => {
  try {
    const groups = await prisma.menuGroup.findMany({
      include: {
        _count: { select: { items: true, sessions: true } },
        createdBy: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    res.json({ groups });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch menu groups" });
  }
});

// Get single group with items & pending requests
router.get("/:id", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const group = await prisma.menuGroup.findUnique({
      where: { id: req.params.id as string },
      include: {
        items: { orderBy: { category: "asc" } },
        requests: {
          include: { user: { select: { id: true, name: true, photo: true } } },
          orderBy: { createdAt: "desc" },
        },
        createdBy: { select: { id: true, name: true } },
        _count: { select: { items: true, sessions: true } },
      },
    });
    if (!group) {
      res.status(404).json({ error: "Menu group not found" });
      return;
    }
    res.json({ group });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch menu group" });
  }
});

// Create group (admin)
router.post("/", authenticate, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { name, description } = req.body;
    if (!name) {
      res.status(400).json({ error: "Name is required" });
      return;
    }
    const group = await prisma.menuGroup.create({
      data: { name, description: description || null, createdById: req.user!.id },
      include: {
        _count: { select: { items: true, sessions: true } },
        createdBy: { select: { id: true, name: true } },
      },
    });
    res.status(201).json({ group });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create menu group" });
  }
});

// Update group (admin)
router.put("/:id", authenticate, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { name, description } = req.body;
    const data: Record<string, unknown> = {};
    if (name) data.name = name;
    if (description !== undefined) data.description = description;

    const group = await prisma.menuGroup.update({
      where: { id: req.params.id as string },
      data,
    });
    res.json({ group });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update menu group" });
  }
});

// Delete group (admin)
router.delete("/:id", authenticate, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const group = await prisma.menuGroup.findUnique({
      where: { id: req.params.id as string },
      include: { items: { select: { image: true } } },
    });
    if (!group) {
      res.status(404).json({ error: "Menu group not found" });
      return;
    }

    await prisma.menuGroup.delete({ where: { id: group.id } });

    for (const item of group.items) {
      if (item.image) {
        fs.unlink(path.join(__dirname, "../..", item.image.replace(/^\//, "")), () => {});
      }
    }

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete menu group" });
  }
});

// --- Items within a group ---

// Add item to group (admin)
router.post(
  "/:id/items",
  authenticate,
  requireAdmin,
  upload.single("image"),
  async (req: AuthRequest, res: Response) => {
    try {
      const { name, description, price, category } = req.body;
      if (!name) {
        res.status(400).json({ error: "Name is required" });
        return;
      }
      const image = req.file ? `/uploads/${req.file.filename}` : null;
      const item = await prisma.menuItem.create({
        data: {
          groupId: req.params.id as string,
          name,
          description: description || null,
          price: price ? parseFloat(price) : null,
          category: category || null,
          image,
        },
      });
      res.status(201).json({ item });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to add menu item" });
    }
  }
);

// Update item (admin)
router.put(
  "/items/:id",
  authenticate,
  requireAdmin,
  upload.single("image"),
  async (req: AuthRequest, res: Response) => {
    try {
      const { name, description, price, category } = req.body;
      const data: Record<string, unknown> = {};
      if (name) data.name = name;
      if (description !== undefined) data.description = description || null;
      if (price !== undefined) data.price = price ? parseFloat(price) : null;
      if (category !== undefined) data.category = category || null;
      let oldImage: string | null | undefined;
      if (req.file) {
        data.image = `/uploads/${req.file.filename}`;
        const oldItem = await prisma.menuItem.findUnique({ where: { id: req.params.id as string }, select: { image: true } });
        oldImage = oldItem?.image;
      }

      const item = await prisma.menuItem.update({
        where: { id: req.params.id as string },
        data,
      });

      if (oldImage) {
        fs.unlink(path.join(__dirname, "../..", oldImage.replace(/^\//, "")), () => {});
      }

      res.json({ item });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to update menu item" });
    }
  }
);

// Delete item (admin)
router.delete("/items/:id", authenticate, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const item = await prisma.menuItem.findUnique({
      where: { id: req.params.id as string },
      select: { id: true, image: true },
    });
    if (!item) {
      res.status(404).json({ error: "Menu item not found" });
      return;
    }

    await prisma.menuItem.delete({ where: { id: item.id } });

    if (item.image) {
      fs.unlink(path.join(__dirname, "../..", item.image.replace(/^\//, "")), () => {});
    }

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete menu item" });
  }
});

// --- Item Requests ---

// User requests a new item
router.post("/:id/requests", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { name, description, price, category } = req.body;
    if (!name) {
      res.status(400).json({ error: "Item name is required" });
      return;
    }
    const request = await prisma.menuItemRequest.create({
      data: {
        groupId: req.params.id as string,
        userId: req.user!.id,
        name,
        description: description || null,
        price: price ? parseFloat(price) : null,
        category: category || null,
      },
      include: { user: { select: { id: true, name: true, photo: true } } },
    });
    res.status(201).json({ request });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create request" });
  }
});

// Approve or reject request (admin)
router.put("/requests/:id", authenticate, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { status } = req.body;
    if (!status || !["APPROVED", "REJECTED"].includes(status)) {
      res.status(400).json({ error: "Status must be APPROVED or REJECTED" });
      return;
    }

    const request = await prisma.$transaction(async (tx) => {
      const existing = await tx.menuItemRequest.findUnique({
        where: { id: req.params.id as string },
      });
      if (!existing) {
        throw new Error("REQUEST_NOT_FOUND");
      }
      if (existing.status !== "PENDING") {
        throw new Error("REQUEST_ALREADY_PROCESSED");
      }

      const updatedRequest = await tx.menuItemRequest.update({
        where: { id: existing.id },
        data: { status },
        include: { group: true },
      });

      if (status === "APPROVED") {
        await tx.menuItem.create({
          data: {
            groupId: existing.groupId,
            name: existing.name,
            description: existing.description,
            price: existing.price,
            category: existing.category,
          },
        });
      }

      return updatedRequest;
    });

    const notifTitle = status === "APPROVED" ? "Request Approved" : "Request Rejected";
    const notifBody = status === "APPROVED"
      ? `Your item "${request.name}" was approved and added to the menu!`
      : `Your item request "${request.name}" was not approved.`;
    await prisma.notification.create({
      data: { userId: request.userId, type: "REQUEST_STATUS", title: notifTitle, message: notifBody },
    });
    await sendPushToUser(request.userId, { title: notifTitle, body: notifBody });

    res.json({ request });
  } catch (err) {
    if (err instanceof Error && err.message === "REQUEST_NOT_FOUND") {
      res.status(404).json({ error: "Request not found" });
      return;
    }
    if (err instanceof Error && err.message === "REQUEST_ALREADY_PROCESSED") {
      res.status(400).json({ error: "Request has already been processed" });
      return;
    }
    console.error(err);
    res.status(500).json({ error: "Failed to update request" });
  }
});

export default router;
