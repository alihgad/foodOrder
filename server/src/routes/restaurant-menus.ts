import { Router, Response } from "express";
import fs from "fs";
import path from "path";
import prisma from "../lib/prisma";
import { authenticate, requireAdmin, AuthRequest } from "../middleware/auth";
import { upload } from "../middleware/upload";

const router = Router();

router.get("/", authenticate, async (_req: AuthRequest, res: Response) => {
  try {
    const menus = await prisma.restaurantMenu.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        uploadedBy: {
          select: { id: true, name: true, photo: true },
        },
      },
    });
    res.json({ menus });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch menus" });
  }
});

router.post(
  "/",
  authenticate,
  requireAdmin,
  upload.single("image"),
  async (req: AuthRequest, res: Response) => {
    try {
      const { name } = req.body;

      if (!name) {
        res.status(400).json({ error: "Restaurant name is required" });
        return;
      }

      if (!req.file) {
        res.status(400).json({ error: "Menu image is required" });
        return;
      }

      const menu = await prisma.restaurantMenu.create({
        data: {
          name,
          image: `/uploads/${req.file.filename}`,
          uploadedById: req.user!.id,
        },
        include: {
          uploadedBy: {
            select: { id: true, name: true, photo: true },
          },
        },
      });

      res.status(201).json({ menu });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to upload menu" });
    }
  }
);

router.delete(
  "/:id",
  authenticate,
  requireAdmin,
  async (req: AuthRequest, res: Response) => {
    try {
      const id = req.params.id as string;

      const menu = await prisma.restaurantMenu.findUnique({ where: { id } });
      if (!menu) {
        res.status(404).json({ error: "Menu not found" });
        return;
      }

      // Delete the image file
      const imagePath = path.join(__dirname, "../..", menu.image.replace(/^\//, ""));
      if (fs.existsSync(imagePath)) {
        fs.unlinkSync(imagePath);
      }

      await prisma.restaurantMenu.delete({ where: { id } });
      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to delete menu" });
    }
  }
);

export default router;
