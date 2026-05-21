import { Request, Response } from "express";
import { prisma } from "../utils/prisma";
import { loadEnv } from "../utils/env";
import { ProductUnit } from "@prisma/client";

const env = loadEnv();

export async function createOrder(req: Request, res: Response) {
  try {
    const { items, orderType, deliveryAddress, deliveryDate, notes } = req.body;
    const customerId = req.auth!.userId;

    let subtotal = 0;
    const orderItems: Array<{
      productId: string;
      productName: string;
      quantity: number;
      unit: string;
      price: number;
      subtotal: number;
      isEceran?: boolean;
      eceranNominal?: number;
    }> = [];

    for (const item of items) {
      const product = await prisma.product.findUnique({
        where: { id: item.productId },
        include: { prices: { orderBy: { effectiveDate: "desc" }, take: 1 } },
      });

      if (!product || !product.isActive) {
        res.status(400).json({ error: `Product ${item.productId} not found` });
        return;
      }

      const currentPrice = product.prices[0];
      if (!currentPrice) {
        res.status(400).json({ error: `No price for ${product.name}` });
        return;
      }

      let price: number;
      let itemSubtotal: number;

      if (item.isEceran && item.eceranNominal) {
        price = Number(item.eceranNominal);
        itemSubtotal = price * Number(item.quantity);
      } else {
        price = Number(currentPrice.price);
        itemSubtotal = price * Number(item.quantity);
      }

      subtotal += itemSubtotal;

      orderItems.push({
        productId: item.productId,
        productName: product.name,
        quantity: Number(item.quantity),
        unit: item.unit || product.unit,
        price,
        subtotal: itemSubtotal,
        isEceran: item.isEceran || false,
        eceranNominal: item.eceranNominal ? Number(item.eceranNominal) : undefined,
      });
    }

    // Free delivery logic
    const freeDeliveryThreshold = env.FREE_DELIVERY_THRESHOLD;
    const deliveryFee = orderType === "DELIVERY" && subtotal < freeDeliveryThreshold ? 10000 : 0;
    const totalAmount = subtotal + deliveryFee;

    // Validate delivery requirements
    if (orderType === "DELIVERY" && !deliveryAddress) {
      res.status(400).json({ error: "Delivery address required" });
      return;
    }

    const order = await prisma.order.create({
      data: {
        customerId,
        orderType,
        status: "PENDING",
        subtotal,
        deliveryFee,
        totalAmount,
        deliveryAddress,
        deliveryDate: deliveryDate ? new Date(deliveryDate) : null,
        notes,
        items: {
          create: orderItems.map(({ productId: pid, ...rest }) => ({
            ...rest,
            productId: pid,
            unit: rest.unit as ProductUnit,
            product: { connect: { id: pid } },
          })),
        },
      },
      include: { items: true },
    });

    res.status(201).json(order);
  } catch (error) {
    console.error("Create order error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function getOrders(req: Request, res: Response) {
  try {
    const { status, type, customerId } = req.query;
    const where: Record<string, unknown> = {};

    if (status) where.status = String(status);
    if (type) where.orderType = String(type);

    // Customer sees only their orders; owner/staff see all
    if (req.auth!.role === "CUSTOMER") {
      where.customerId = req.auth!.userId;
    } else if (customerId) {
      where.customerId = String(customerId);
    }

    const orders = await prisma.order.findMany({
      where,
      include: {
        customer: { select: { id: true, name: true, phone: true } },
        items: true,
        payment: true,
        delivery: true,
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    });

    res.json(orders);
  } catch (error) {
    console.error("Get orders error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function getOrder(req: Request, res: Response) {
  try {
    const order = await prisma.order.findUnique({
      where: { id: req.params.id },
      include: {
        customer: { select: { id: true, name: true, phone: true, address: true } },
        items: true,
        payment: true,
        delivery: true,
      },
    });

    if (!order) {
      res.status(404).json({ error: "Order not found" });
      return;
    }

    // Customer can only see their own orders
    if (req.auth!.role === "CUSTOMER" && order.customerId !== req.auth!.userId) {
      res.status(403).json({ error: "Access denied" });
      return;
    }

    res.json(order);
  } catch (error) {
    console.error("Get order error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function updateOrderStatus(req: Request, res: Response) {
  try {
    const { status, cancellationReason } = req.body;

    const order = await prisma.order.findUnique({ where: { id: req.params.id } });
    if (!order) {
      res.status(404).json({ error: "Order not found" });
      return;
    }

    const updated = await prisma.order.update({
      where: { id: req.params.id },
      data: {
        status,
        cancellationReason: status === "CANCELLED" ? cancellationReason : null,
      },
      include: { items: true, payment: true },
    });

    // If completed, deduct inventory
    if (status === "COMPLETED") {
      for (const item of updated.items) {
        const batches = await prisma.inventoryBatch.findMany({
          where: { productId: item.productId, quantity: { gt: 0 } },
          orderBy: { expiryDate: "asc" },
        });

        let remaining = Number(item.quantity);
        for (const batch of batches) {
          if (remaining <= 0) break;
          const deduct = Math.min(Number(batch.quantity), remaining);
          await prisma.inventoryBatch.update({
            where: { id: batch.id },
            data: { quantity: Number(batch.quantity) - deduct },
          });
          remaining -= deduct;
        }
      }
    }

    res.json(updated);
  } catch (error) {
    console.error("Update order status error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}
