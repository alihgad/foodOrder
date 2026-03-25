import { Router, Response } from "express";
import prisma from "../lib/prisma";
import { authenticate, requireAdmin, AuthRequest } from "../middleware/auth";
import { upload } from "../middleware/upload";

const router = Router();

router.get("/", authenticate, requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const users = await prisma.user.findMany({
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
      orderBy: { createdAt: "desc" },
    });
    res.json({ users });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch users" });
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
      if (age) data.age = parseInt(age);
      if (gender !== undefined) data.gender = gender;
      if (company !== undefined) data.company = company;
      if (photo) data.photo = photo;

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

      res.json({ user });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to update profile" });
    }
  }
);

export default router;
