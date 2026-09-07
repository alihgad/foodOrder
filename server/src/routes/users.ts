import { Router, Response } from "express";
import fs from "fs";
import path from "path";
import prisma from "../lib/prisma";
import { authenticate, requireAdmin, AuthRequest } from "../middleware/auth";
import { upload } from "../middleware/upload";

const router = Router();

const userSelect = {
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

router.get("/", authenticate, requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const users = await prisma.user.findMany({
      select: userSelect,
      orderBy: { createdAt: "desc" },
    });
    res.json({ users });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch users" });
  }
});

router.put("/:id/role", authenticate, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;
    const { role } = req.body as { role?: unknown };

    if (role !== "ADMIN" && role !== "USER") {
      res.status(400).json({ error: "Role must be ADMIN or USER" });
      return;
    }

    if (id === req.user!.id) {
      res.status(400).json({ error: "Cannot change your own role" });
      return;
    }

    const existingUser = await prisma.user.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existingUser) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const user = await prisma.user.update({
      where: { id },
      data: { role },
      select: userSelect,
    });
    res.json({ user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update user role" });
  }
});

router.put("/:id/ban", authenticate, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;
    if (id === req.user!.id) {
      res.status(400).json({ error: "Cannot ban yourself" });
      return;
    }
    const user = await prisma.user.update({
      where: { id },
      data: { banned: true },
      select: userSelect,
    });
    res.json({ user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to ban user" });
  }
});

router.put("/:id/unban", authenticate, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const user = await prisma.user.update({
      where: { id: req.params.id as string },
      data: { banned: false },
      select: userSelect,
    });
    res.json({ user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to unban user" });
  }
});

router.delete("/:id", authenticate, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;
    if (id === req.user!.id) {
      res.status(400).json({ error: "Cannot delete yourself" });
      return;
    }
    // Delete all related data then the user
    await prisma.$transaction([
      prisma.notification.deleteMany({ where: { userId: id } }),
      prisma.pollVote.deleteMany({ where: { userId: id } }),
      prisma.orderItem.deleteMany({ where: { order: { userId: id } } }),
      prisma.order.deleteMany({ where: { userId: id } }),
      prisma.token.deleteMany({ where: { userId: id } }),
      prisma.menuItemRequest.deleteMany({ where: { userId: id } }),
      prisma.user.delete({ where: { id } }),
    ]);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete user" });
  }
});

router.put(
  "/profile",
  authenticate,
  upload.single("photo"),
  async (req: AuthRequest, res: Response) => {
    try {
      const { name, age, gender, company } = req.body;
      const photo = req.file ? `/uploads/${req.file.filename}` : undefined;

      const data: Record<string, unknown> = {};
      if (name) data.name = name;
      if (age) {
        const parsedAge = parseInt(age);
        if (!isNaN(parsedAge)) data.age = parsedAge;
      }
      if (gender !== undefined) data.gender = gender;
      if (company !== undefined) data.company = company;
      if (photo) data.photo = photo;

      let oldPhoto: string | null | undefined;
      if (photo) {
        const oldUser = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { photo: true } });
        oldPhoto = oldUser?.photo;
      }

      const user = await prisma.user.update({
        where: { id: req.user!.id },
        data,
        select: {
          id: true,
          email: true,
          name: true,
          age: true,
          gender: true,
          company: true,
          photo: true,
          role: true,
          createdAt: true,
        },
      });

      if (oldPhoto) {
        fs.unlink(path.join(__dirname, "../..", oldPhoto.replace(/^\//, "")), () => {});
      }

      res.json({ user });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to update profile" });
    }
  }
);

router.delete("/profile/photo", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { photo: true } });
    if (!user?.photo) {
      res.status(400).json({ error: "No photo to delete" });
      return;
    }

    await prisma.user.update({ where: { id: req.user!.id }, data: { photo: null } });
    fs.unlink(path.join(__dirname, "../..", user.photo.replace(/^\//, "")), () => {});

    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete photo" });
  }
});

export default router;
