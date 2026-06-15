import { Router, Response } from "express";
import prisma from "../lib/prisma";
import { authenticate, requireAdmin, AuthRequest } from "../middleware/auth";

const router = Router();
const contactSelect = {
  id: true,
  restaurantName: true,
  phone: true,
  address: true,
  notes: true,
  createdById: true,
  createdAt: true,
  updatedAt: true,
  createdBy: { select: { id: true, name: true, photo: true } },
};

const required = (value: unknown) => typeof value === "string" ? value.trim() : "";
const optional = (value: unknown) => typeof value === "string" ? value.trim() || null : null;

function validationError(restaurantName: string, phone: string) {
  if (!restaurantName || !phone) return "Restaurant name and phone are required";
  if (restaurantName.length > 120 || phone.length > 40) return "Restaurant name or phone is too long";
  return null;
}

router.get("/", authenticate, async (_req: AuthRequest, res: Response) => {
  try {
    const contacts = await prisma.restaurantContact.findMany({
      orderBy: [{ restaurantName: "asc" }, { createdAt: "desc" }],
      select: contactSelect,
    });
    res.json({ contacts });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch restaurant contacts" });
  }
});

router.post("/", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const restaurantName = required(req.body.restaurantName);
    const phone = required(req.body.phone);
    const address = optional(req.body.address);
    const notes = optional(req.body.notes);
    const error = validationError(restaurantName, phone);
    if (error) {
      res.status(400).json({ error });
      return;
    }
    if ((address && address.length > 300) || (notes && notes.length > 1000)) {
      res.status(400).json({ error: "Address or notes are too long" });
      return;
    }
    const contact = await prisma.restaurantContact.create({
      data: {
        restaurantName,
        phone,
        address,
        notes,
        createdById: req.user!.id,
      },
      select: contactSelect,
    });
    res.status(201).json({ contact });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to add restaurant contact" });
  }
});

router.put("/:id", authenticate, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;
    const restaurantName = required(req.body.restaurantName);
    const phone = required(req.body.phone);
    const address = optional(req.body.address);
    const notes = optional(req.body.notes);
    const error = validationError(restaurantName, phone);
    if (error) {
      res.status(400).json({ error });
      return;
    }
    if ((address && address.length > 300) || (notes && notes.length > 1000)) {
      res.status(400).json({ error: "Address or notes are too long" });
      return;
    }
    const existing = await prisma.restaurantContact.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: "Restaurant contact not found" });
      return;
    }
    const contact = await prisma.restaurantContact.update({
      where: { id },
      data: {
        restaurantName,
        phone,
        address,
        notes,
      },
      select: contactSelect,
    });
    res.json({ contact });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to update restaurant contact" });
  }
});

router.delete("/:id", authenticate, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string;
    const existing = await prisma.restaurantContact.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: "Restaurant contact not found" });
      return;
    }
    await prisma.restaurantContact.delete({ where: { id } });
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to delete restaurant contact" });
  }
});

export default router;
