import { Request, Response } from "express";
import { prisma } from "../utils/prisma";
import { loadEnv } from "../utils/env";
import crypto from "crypto";

const env = loadEnv();

function generateQRIS(amount: number, orderId: string): { raw: string; expiryDate: Date } {
  // Dynamic QRIS implementation based on https://github.com/verssache/qris-dinamis
  // For production, integrate with actual QRIS provider
  const expiryMinutes = env.QRIS_EXPIRY_MINUTES;
  const expiryDate = new Date(Date.now() + expiryMinutes * 60 * 1000);

  // Generate a mock QRIS payload for development
  const invoiceId = `INV-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
  const raw = JSON.stringify({
    version: "01",
    category: "DYNAMIC",
    acquirer: "GPN",
    merchantId: "POS-TOKO-SAYUR",
    invoiceId,
    amount: amount.toFixed(2),
    currency: "IDR",
    expiryDate: expiryDate.toISOString(),
    checksum: crypto.randomBytes(8).toString("hex"),
  });

  return { raw, expiryDate };
}

export async function createPayment(req: Request, res: Response) {
  try {
    const { orderId, transactionId, amount, method } = req.body;

    if (method === "QRIS") {
      const { raw, expiryDate } = generateQRIS(amount, orderId || transactionId);

      const payment = await prisma.payment.create({
        data: {
          orderId: orderId || null,
          transactionId: transactionId || null,
          amount,
          method: "QRIS",
          status: "PENDING",
          qrisRaw: raw,
          qrisExpiry: expiryDate,
        },
      });

      res.status(201).json(payment);
    } else {
      const payment = await prisma.payment.create({
        data: {
          orderId: orderId || null,
          transactionId: transactionId || null,
          amount,
          method: "CASH",
          status: "PAID",
          paidAt: new Date(),
        },
      });

      res.status(201).json(payment);
    }
  } catch (error) {
    console.error("Create payment error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function checkPaymentStatus(req: Request, res: Response) {
  try {
    const payment = await prisma.payment.findFirst({
      where: {
        OR: [{ orderId: req.params.refId }, { transactionId: req.params.refId }],
      },
    });

    if (!payment) {
      res.status(404).json({ error: "Payment not found" });
      return;
    }

    // Check if QRIS has expired
    if (payment.qrisExpiry && new Date() > payment.qrisExpiry && payment.status === "PENDING") {
      await prisma.payment.update({
        where: { id: payment.id },
        data: { status: "EXPIRED" },
      });

      // Cancel associated order/transaction
      if (payment.orderId) {
        await prisma.order.update({
          where: { id: payment.orderId },
          data: { status: "CANCELLED", cancellationReason: "Payment expired" },
        });
      }

      res.json({ ...payment, status: "EXPIRED" });
      return;
    }

    res.json(payment);
  } catch (error) {
    console.error("Check payment error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function confirmPayment(req: Request, res: Response) {
  try {
    const payment = await prisma.payment.update({
      where: { id: req.params.id },
      data: { status: "PAID", paidAt: new Date() },
    });

    // Update associated order
    if (payment.orderId) {
      await prisma.order.update({
        where: { id: payment.orderId },
        data: { status: "CONFIRMED" },
      });
    }

    // Update associated transaction
    if (payment.transactionId) {
      await prisma.transaction.update({
        where: { id: payment.transactionId },
        data: { paymentStatus: "PAID" },
      });
    }

    res.json(payment);
  } catch (error) {
    console.error("Confirm payment error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function getPayments(req: Request, res: Response) {
  try {
    const { status } = req.query;
    const where: Record<string, unknown> = {};
    if (status) where.status = String(status);

    const payments = await prisma.payment.findMany({
      where,
      include: {
        order: { select: { id: true, customer: { select: { name: true } } } },
        transaction: { select: { id: true, user: { select: { name: true } } } },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    });

    res.json(payments);
  } catch (error) {
    console.error("Get payments error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}
