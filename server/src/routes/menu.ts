import { Router, Response } from "express";
import prisma from "../lib/prisma";
import { authenticate, requireAdmin, AuthRequest } from "../middleware/auth";
import { upload } from "../middleware/upload";

const router = Router();

router.post(
  "/sessions/:sessionId/menu",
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

      const menuItem = await prisma.menuItem.create({
        data: {
          sessionId: req.params.sessionId as string,
          name,
          description: description || null,
          price: price ? parseFloat(price) : null,
          category: category || null,
          image,
        },
      });

      res.status(201).json({ menuItem });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to add menu item" });
    }
  }
);

router.delete(
  "/menu/:id",
  authenticate,
  requireAdmin,
  async (_req: AuthRequest, res: Response) => {
    try {
      await prisma.menuItem.delete({ where: { id: _req.params.id as string } });
      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to delete menu item" });
    }
  }
);

export default router;
