import { Request, Response } from "express";
import { prisma } from "../utils/prisma";

export async function addBatch(req: Request, res: Response) {
  try {
    const batch = await prisma.inventoryBatch.create({ data: req.body });
    res.status(201).json(batch);
  } catch (error) {
    console.error("Add batch error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function getBatches(req: Request, res: Response) {
  try {
    const { productId, expiring } = req.query;
    const where: Record<string, unknown> = { quantity: { gt: 0 } };

    if (productId) where.productId = String(productId);
    if (expiring === "true") {
      const threeDaysFromNow = new Date();
      threeDaysFromNow.setDate(threeDaysFromNow.getDate() + 3);
      where.expiryDate = { lte: threeDaysFromNow, not: null };
    }

    const batches = await prisma.inventoryBatch.findMany({
      where,
      include: {
        product: { select: { id: true, name: true, unit: true } },
        supplier: { select: { id: true, name: true } },
      },
      orderBy: [{ expiryDate: "asc" }, { receivedDate: "desc" }],
    });

    res.json(batches);
  } catch (error) {
    console.error("Get batches error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function updateBatch(req: Request, res: Response) {
  try {
    const batch = await prisma.inventoryBatch.update({
      where: { id: req.params.id },
      data: req.body,
    });
    res.json(batch);
  } catch (error) {
    console.error("Update batch error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function getExpiringProducts(req: Request, res: Response) {
  try {
    const days = Number(req.query.days) || 3;
    const threshold = new Date();
    threshold.setDate(threshold.getDate() + days);

    const batches = await prisma.inventoryBatch.findMany({
      where: {
        quantity: { gt: 0 },
        expiryDate: { lte: threshold, not: null },
      },
      include: {
        product: { select: { id: true, name: true, image: true } },
      },
      orderBy: { expiryDate: "asc" },
    });

    const grouped = batches.reduce(
      (acc, batch) => {
        const key = batch.productId;
        if (!acc[key]) {
          acc[key] = {
            product: batch.product,
            batches: [],
            totalQuantity: 0,
          };
        }
        acc[key].batches.push(batch);
        acc[key].totalQuantity += Number(batch.quantity);
        return acc;
      },
      {} as Record<string, { product: { id: string; name: string; image: string | null }; batches: typeof batches; totalQuantity: number }>,
    );

    res.json(Object.values(grouped));
  } catch (error) {
    console.error("Expiring products error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}
