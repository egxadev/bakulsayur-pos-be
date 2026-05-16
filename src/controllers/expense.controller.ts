import { Request, Response } from "express";
import { prisma } from "../utils/prisma";

export async function createExpense(req: Request, res: Response) {
  try {
    const { category, description, amount, expenseDate } = req.body;
    const expense = await prisma.expense.create({
      data: {
        category,
        description,
        amount,
        expenseDate: expenseDate ? new Date(expenseDate) : new Date(),
        createdBy: req.auth!.userId,
      },
    });
    res.status(201).json(expense);
  } catch (error) {
    console.error("Create expense error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function getExpenses(req: Request, res: Response) {
  try {
    const { category, startDate, endDate } = req.query;
    const where: Record<string, unknown> = {};

    if (category) where.category = String(category);
    if (startDate || endDate) {
      where.expenseDate = {};
      if (startDate) (where.expenseDate as Record<string, unknown>).gte = new Date(String(startDate));
      if (endDate) (where.expenseDate as Record<string, unknown>).lte = new Date(String(endDate));
    }

    const expenses = await prisma.expense.findMany({
      where,
      orderBy: { expenseDate: "desc" },
      take: 200,
    });

    res.json(expenses);
  } catch (error) {
    console.error("Get expenses error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function deleteExpense(req: Request, res: Response) {
  try {
    await prisma.expense.delete({ where: { id: req.params.id } });
    res.json({ message: "Expense deleted" });
  } catch (error) {
    console.error("Delete expense error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function getExpenseCategories(req: Request, res: Response) {
  try {
    const expenses = await prisma.expense.findMany({
      select: { category: true },
      distinct: ["category"],
      orderBy: { category: "asc" },
    });
    res.json(expenses.map((e) => e.category));
  } catch (error) {
    console.error("Get categories error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}
