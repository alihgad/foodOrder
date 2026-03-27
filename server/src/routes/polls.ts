import { Router, Response } from "express";
import prisma from "../lib/prisma";
import { authenticate, requireAdmin, AuthRequest } from "../middleware/auth";

const router = Router();

// List all global polls (no sessionId)
router.get("/polls", authenticate, async (_req: AuthRequest, res: Response) => {
  try {
    const polls = await prisma.poll.findMany({
      where: { sessionId: null },
      include: {
        options: { include: { _count: { select: { votes: true } } } },
        votes: { select: { userId: true, optionId: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    res.json({ polls });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch polls" });
  }
});

// Create a global poll (admin)
router.post("/polls", authenticate, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const { question, options } = req.body;
    if (!question || !options || !Array.isArray(options) || options.length < 2) {
      res.status(400).json({ error: "Question and at least 2 options required" });
      return;
    }

    const poll = await prisma.poll.create({
      data: {
        question,
        options: {
          create: options.map((name: string) => ({ name })),
        },
      },
      include: {
        options: { include: { _count: { select: { votes: true } } } },
      },
    });

    res.status(201).json({ poll });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create poll" });
  }
});

// Delete a poll (admin)
router.delete("/polls/:id", authenticate, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    await prisma.poll.delete({ where: { id: req.params.id as string } });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete poll" });
  }
});

// Vote on a poll
router.post("/polls/:id/vote", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { optionId } = req.body;
    if (!optionId) {
      res.status(400).json({ error: "optionId is required" });
      return;
    }

    const poll = await prisma.poll.findUnique({
      where: { id: req.params.id as string },
    });
    if (!poll || poll.status === "CLOSED") {
      res.status(400).json({ error: "Poll not found or closed" });
      return;
    }

    const option = await prisma.pollOption.findFirst({
      where: { id: optionId, pollId: poll.id },
    });
    if (!option) {
      res.status(400).json({ error: "Invalid option for this poll" });
      return;
    }

    const vote = await prisma.pollVote.upsert({
      where: {
        pollId_userId: { pollId: req.params.id as string, userId: req.user!.id },
      },
      update: { optionId },
      create: {
        pollId: req.params.id as string,
        optionId,
        userId: req.user!.id,
      },
    });

    res.json({ vote });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to vote" });
  }
});

// Close a poll (admin)
router.put("/polls/:id/close", authenticate, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const poll = await prisma.poll.update({
      where: { id: req.params.id as string },
      data: { status: "CLOSED" },
      include: {
        options: { include: { _count: { select: { votes: true } } } },
      },
    });
    res.json({ poll });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to close poll" });
  }
});

export default router;
