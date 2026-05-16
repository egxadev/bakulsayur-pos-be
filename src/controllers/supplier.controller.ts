import { Request, Response } from "express";
import { prisma } from "../utils/prisma";

export async function createSupplier(req: Request, res: Response) {
  try {
    const supplier = await prisma.supplier.create({ data: req.body });
    res.status(201).json(supplier);
  } catch (error) {
    console.error("Create supplier error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function getSuppliers(req: Request, res: Response) {
  try {
    const suppliers = await prisma.supplier.findMany({
      where: { isActive: true },
      include: {
        debts: { where: { isPaid: false } },
      },
      orderBy: { name: "asc" },
    });

    const result = suppliers.map((s) => ({
      ...s,
      totalDebt: s.debts.reduce((sum, d) => sum + Number(d.amount) - Number(d.paidAmount), 0),
    }));

    res.json(result);
  } catch (error) {
    console.error("Get suppliers error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function getSupplier(req: Request, res: Response) {
  try {
    const supplier = await prisma.supplier.findUnique({
      where: { id: req.params.id },
      include: {
        debts: { orderBy: { createdAt: "desc" } },
        batches: { include: { product: { select: { id: true, name: true } } }, orderBy: { receivedDate: "desc" }, take: 50 },
      },
    });

    if (!supplier) {
      res.status(404).json({ error: "Supplier not found" });
      return;
    }

    res.json(supplier);
  } catch (error) {
    console.error("Get supplier error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function updateSupplier(req: Request, res: Response) {
  try {
    const supplier = await prisma.supplier.update({
      where: { id: req.params.id },
      data: req.body,
    });
    res.json(supplier);
  } catch (error) {
    console.error("Update supplier error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function deleteSupplier(req: Request, res: Response) {
  try {
    await prisma.supplier.update({
      where: { id: req.params.id },
      data: { isActive: false },
    });
    res.json({ message: "Supplier deactivated" });
  } catch (error) {
    console.error("Delete supplier error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function addDebt(req: Request, res: Response) {
  try {
    const { supplierId, amount, description, dueDate } = req.body;
    const debt = await prisma.supplierDebt.create({
      data: {
        supplierId,
        amount,
        description,
        dueDate: dueDate ? new Date(dueDate) : null,
      },
      include: { supplier: { select: { name: true } } },
    });
    res.status(201).json(debt);
  } catch (error) {
    console.error("Add debt error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function payDebt(req: Request, res: Response) {
  try {
    const { debtId, amount } = req.body;

    const debt = await prisma.supplierDebt.findUnique({ where: { id: debtId } });
    if (!debt) {
      res.status(404).json({ error: "Debt not found" });
      return;
    }

    const newPaidAmount = Number(debt.paidAmount) + amount;
    const isFullyPaid = newPaidAmount >= Number(debt.amount);

    const updated = await prisma.supplierDebt.update({
      where: { id: debtId },
      data: {
        paidAmount: newPaidAmount,
        isPaid: isFullyPaid,
        paidAt: isFullyPaid ? new Date() : debt.paidAt,
      },
      include: { supplier: { select: { name: true } } },
    });

    res.json(updated);
  } catch (error) {
    console.error("Pay debt error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function getDebts(req: Request, res: Response) {
  try {
    const { supplierId, isPaid } = req.query;
    const where: Record<string, unknown> = {};

    if (supplierId) where.supplierId = String(supplierId);
    if (isPaid !== undefined) where.isPaid = isPaid === "true";

    const debts = await prisma.supplierDebt.findMany({
      where,
      include: { supplier: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
    });

    res.json(debts);
  } catch (error) {
    console.error("Get debts error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}
