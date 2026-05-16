import { Request, Response } from "express";
import { prisma } from "../utils/prisma";

export async function createProduct(req: Request, res: Response) {
  try {
    const product = await prisma.product.create({ data: req.body });
    res.status(201).json(product);
  } catch (error) {
    console.error("Create product error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function getProducts(req: Request, res: Response) {
  try {
    const { search, unit, active } = req.query;

    const where: Record<string, unknown> = {};
    if (search) where.name = { contains: String(search), mode: "insensitive" };
    if (unit) where.unit = String(unit);
    if (active !== undefined) where.isActive = active === "true";

    const products = await prisma.product.findMany({
      where,
      include: {
        prices: { orderBy: { effectiveDate: "desc" }, take: 1 },
        batches: {
          where: { quantity: { gt: 0 } },
          select: { quantity: true, unit: true, expiryDate: true },
        },
      },
      orderBy: { name: "asc" },
    });

    const result = products.map((p) => ({
      ...p,
      currentPrice: p.prices[0]?.price || null,
      stock: p.batches.reduce((sum, b) => sum + Number(b.quantity), 0),
      batches: undefined,
      prices: undefined,
    }));

    res.json(result);
  } catch (error) {
    console.error("Get products error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function getProduct(req: Request, res: Response) {
  try {
    const product = await prisma.product.findUnique({
      where: { id: req.params.id },
      include: {
        prices: { orderBy: { effectiveDate: "desc" } },
        batches: {
          where: { quantity: { gt: 0 } },
          include: { supplier: { select: { id: true, name: true } } },
          orderBy: { expiryDate: "asc" },
        },
      },
    });

    if (!product) {
      res.status(404).json({ error: "Product not found" });
      return;
    }

    res.json(product);
  } catch (error) {
    console.error("Get product error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function updateProduct(req: Request, res: Response) {
  try {
    const product = await prisma.product.update({
      where: { id: req.params.id },
      data: req.body,
    });
    res.json(product);
  } catch (error) {
    console.error("Update product error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function deleteProduct(req: Request, res: Response) {
  try {
    await prisma.product.update({
      where: { id: req.params.id },
      data: { isActive: false },
    });
    res.json({ message: "Product deactivated" });
  } catch (error) {
    console.error("Delete product error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function setProductPrice(req: Request, res: Response) {
  try {
    const { productId, price, purchasePrice, effectiveDate } = req.body;
    const priceRecord = await prisma.productPrice.create({
      data: {
        productId,
        price,
        purchasePrice,
        effectiveDate: effectiveDate ? new Date(effectiveDate) : new Date(),
      },
    });
    res.status(201).json(priceRecord);
  } catch (error) {
    console.error("Set price error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function getPriceHistory(req: Request, res: Response) {
  try {
    const prices = await prisma.productPrice.findMany({
      where: { productId: req.params.id },
      orderBy: { effectiveDate: "desc" },
      take: 90,
    });
    res.json(prices);
  } catch (error) {
    console.error("Get price history error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}
