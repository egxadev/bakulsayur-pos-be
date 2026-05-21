import { Request, Response } from "express";
import { prisma } from "../utils/prisma";
import { loadEnv } from "../utils/env";
import { ProductUnit } from "@prisma/client";

const env = loadEnv();

export async function createTransaction(req: Request, res: Response) {
  try {
    const { items, discount, paymentMethod, notes } = req.body;
    const userId = req.auth!.userId;

    // Calculate totals and validate stock
    let totalAmount = 0;
    const transactionItems: Array<{
      productId: string;
      productName: string;
      quantity: number;
      unit: string;
      price: number;
      subtotal: number;
      isEceran: boolean;
      eceranNominal?: number;
    }> = [];

    for (const item of items) {
      const product = await prisma.product.findUnique({
        where: { id: item.productId },
        include: { prices: { orderBy: { effectiveDate: "desc" }, take: 1 } },
      });

      if (!product || !product.isActive) {
        res.status(400).json({ error: `Product ${item.productId} not found or inactive` });
        return;
      }

      const currentPrice = product.prices[0];
      if (!currentPrice) {
        res.status(400).json({ error: `No price set for ${product.name}` });
        return;
      }

      const price = Number(currentPrice.price);
      let subtotal: number;

      if (item.isEceran && item.eceranNominal) {
        // Eceran: quantity is number of items, calculate based on nominal
        subtotal = Number(item.eceranNominal) * Number(item.quantity);
      } else {
        subtotal = price * Number(item.quantity);
      }

      totalAmount += subtotal;

      transactionItems.push({
        productId: item.productId,
        productName: product.name,
        quantity: Number(item.quantity),
        unit: item.unit || product.unit,
        price,
        subtotal,
        isEceran: item.isEceran || false,
        eceranNominal: item.eceranNominal ? Number(item.eceranNominal) : undefined,
      });
    }

    const finalAmount = totalAmount - (Number(discount) || 0);

    // Create transaction
    const transaction = await prisma.$transaction(async (tx) => {
      const t = await tx.transaction.create({
        data: {
          userId,
          totalAmount,
          discount: discount || 0,
          finalAmount,
          paymentMethod,
          paymentStatus: paymentMethod === "CASH" ? "PAID" : "PENDING",
          notes,
          items: {
            create: transactionItems.map(({ productId: pid, ...rest }) => ({
              ...rest,
              productId: pid,
              unit: rest.unit as ProductUnit,
              product: { connect: { id: pid } },
            })),
          },
        },
        include: { items: true },
      });

      // Deduct from inventory
      for (const item of transactionItems) {
        const batches = await tx.inventoryBatch.findMany({
          where: { productId: item.productId, quantity: { gt: 0 } },
          orderBy: { expiryDate: "asc" },
        });

        let remaining = item.quantity;
        for (const batch of batches) {
          if (remaining <= 0) break;
          const deduct = Math.min(Number(batch.quantity), remaining);
          await tx.inventoryBatch.update({
            where: { id: batch.id },
            data: { quantity: Number(batch.quantity) - deduct },
          });
          remaining -= deduct;
        }
      }

      // Create payment record for cash
      if (paymentMethod === "CASH") {
        await tx.payment.create({
          data: {
            transactionId: t.id,
            amount: finalAmount,
            method: "CASH",
            status: "PAID",
            paidAt: new Date(),
          },
        });
      }

      return t;
    });

    res.status(201).json(transaction);
  } catch (error) {
    console.error("Create transaction error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function getTransactions(req: Request, res: Response) {
  try {
    const { startDate, endDate, paymentMethod, search } = req.query;
    const where: Record<string, unknown> = {};

    if (search) {
      where.OR = [
        { id: { contains: String(search), mode: "insensitive" } },
        { user: { name: { contains: String(search), mode: "insensitive" } } },
      ];
    }

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) (where.createdAt as Record<string, unknown>).gte = new Date(String(startDate));
      if (endDate) (where.createdAt as Record<string, unknown>).lte = new Date(String(endDate));
    }
    if (paymentMethod) where.paymentMethod = String(paymentMethod);

    const transactions = await prisma.transaction.findMany({
      where,
      include: {
        user: { select: { id: true, name: true } },
        items: true,
        payment: true,
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    });

    res.json(transactions);
  } catch (error) {
    console.error("Get transactions error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function getTransaction(req: Request, res: Response) {
  try {
    const transaction = await prisma.transaction.findUnique({
      where: { id: req.params.id },
      include: {
        user: { select: { id: true, name: true } },
        items: true,
        payment: true,
      },
    });

    if (!transaction) {
      res.status(404).json({ error: "Transaction not found" });
      return;
    }

    res.json(transaction);
  } catch (error) {
    console.error("Get transaction error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}
