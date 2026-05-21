import { Request, Response } from "express";
import { prisma } from "../utils/prisma";

export async function getSalesReport(req: Request, res: Response) {
  try {
    const { startDate, endDate, groupBy } = req.query;
    const start = startDate ? new Date(String(startDate)) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(String(endDate)) : new Date();

    // Set end to end of day
    end.setHours(23, 59, 59, 999);

    const transactions = await prisma.transaction.findMany({
      where: {
        createdAt: { gte: start, lte: end },
        paymentStatus: "PAID",
      },
      include: { items: true },
    });

    const orders = await prisma.order.findMany({
      where: {
        createdAt: { gte: start, lte: end },
        status: { in: ["COMPLETED", "DELIVERED"] },
      },
      include: { items: true },
    });

    const totalRevenue = transactions.reduce((s, t) => s + Number(t.finalAmount), 0) +
      orders.reduce((s, o) => s + Number(o.totalAmount), 0);

    const totalTransactions = transactions.length + orders.length;
    const averageOrder = totalTransactions > 0 ? totalRevenue / totalTransactions : 0;

    // Daily breakdown (for chart)
    const daily: Record<string, { date: string; revenue: number; transactions: number }> = {};

    for (const t of transactions) {
      const date = t.createdAt.toISOString().split("T")[0];
      if (!daily[date]) daily[date] = { date, revenue: 0, transactions: 0 };
      daily[date].revenue += Number(t.finalAmount);
      daily[date].transactions += 1;
    }

    for (const o of orders) {
      const date = o.createdAt.toISOString().split("T")[0];
      if (!daily[date]) daily[date] = { date, revenue: 0, transactions: 0 };
      daily[date].revenue += Number(o.totalAmount);
      daily[date].transactions += 1;
    }

    res.json({
      summary: {
        totalRevenue,
        totalTransactions,
        averageOrder,
        inStoreRevenue: transactions.reduce((s, t) => s + Number(t.finalAmount), 0),
        inStoreTransactions: transactions.length,
        onlineRevenue: orders.reduce((s, o) => s + Number(o.totalAmount), 0),
        onlineOrders: orders.length,
      },
      daily: Object.values(daily).sort((a, b) => a.date.localeCompare(b.date)),
    });
  } catch (error) {
    console.error("Sales report error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function getProfitReport(req: Request, res: Response) {
  try {
    const { startDate, endDate } = req.query;
    const start = startDate ? new Date(String(startDate)) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(String(endDate)) : new Date();
    end.setHours(23, 59, 59, 999);

    // Get all sales
    const transactions = await prisma.transaction.findMany({
      where: { createdAt: { gte: start, lte: end }, paymentStatus: "PAID" },
      include: { items: true },
    });

    // Get expenses
    const expenses = await prisma.expense.findMany({
      where: { expenseDate: { gte: start, lte: end } },
    });

    // Calculate COGS from transaction items
    let totalCOGS = 0;
    for (const t of transactions) {
      for (const item of t.items) {
        // Get the purchase price at time of transaction
        const priceRecord = await prisma.productPrice.findFirst({
          where: {
            productId: item.productId,
            purchasePrice: { not: null },
            effectiveDate: { lte: t.createdAt },
          },
          orderBy: { effectiveDate: "desc" },
        });
        if (priceRecord?.purchasePrice) {
          totalCOGS += Number(priceRecord.purchasePrice) * Number(item.quantity);
        }
      }
    }

    const totalRevenue = transactions.reduce((s, t) => s + Number(t.finalAmount), 0);
    const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount), 0);
    const grossProfit = totalRevenue - totalCOGS;
    const netProfit = grossProfit - totalExpenses;
    const profitMargin = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;

    res.json({
      totalRevenue,
      totalCOGS,
      grossProfit,
      totalExpenses,
      netProfit,
      profitMargin: Math.round(profitMargin * 100) / 100,
      expenseBreakdown: expenses.reduce(
        (acc, e) => {
          const cat = e.category;
          if (!acc[cat]) acc[cat] = 0;
          acc[cat] += Number(e.amount);
          return acc;
        },
        {} as Record<string, number>,
      ),
    });
  } catch (error) {
    console.error("Profit report error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function getTopProducts(req: Request, res: Response) {
  try {
    const { startDate, endDate, limit } = req.query;
    const start = startDate ? new Date(String(startDate)) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(String(endDate)) : new Date();
    end.setHours(23, 59, 59, 999);

    const items = await prisma.transactionItem.findMany({
      where: {
        transaction: {
          createdAt: { gte: start, lte: end },
          paymentStatus: "PAID",
        },
      },
      include: { product: { select: { id: true, name: true, unit: true } } },
    });

    const orderItems = await prisma.orderItem.findMany({
      where: {
        order: {
          createdAt: { gte: start, lte: end },
          status: { in: ["COMPLETED", "DELIVERED"] },
        },
      },
      include: { product: { select: { id: true, name: true, unit: true } } },
    });

    const allItems = [...items, ...orderItems];
    const productMap: Record<string, { product: { id: string; name: string; unit: string }; quantity: number; revenue: number }> = {};

    for (const item of allItems) {
      const key = item.productId;
      if (!productMap[key]) {
        productMap[key] = { product: item.product, quantity: 0, revenue: 0 };
      }
      productMap[key].quantity += Number(item.quantity);
      productMap[key].revenue += Number(item.subtotal);
    }

    const top = Object.values(productMap)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, Number(limit) || 10);

    res.json(top);
  } catch (error) {
    console.error("Top products error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function getInventoryReport(req: Request, res: Response) {
  try {
    const products = await prisma.product.findMany({
      where: { isActive: true },
      include: {
        batches: { where: { quantity: { gt: 0 } } },
        prices: { orderBy: { effectiveDate: "desc" }, take: 1 },
      },
    });

    const report = products.map((p) => {
      const totalStock = p.batches.reduce((s, b) => s + Number(b.quantity), 0);
      const hasExpiring = p.batches.some((b) => b.expiryDate && b.expiryDate <= new Date(Date.now() + 3 * 24 * 60 * 60 * 1000));
      const expiredBatches = p.batches.filter((b) => b.expiryDate && b.expiryDate <= new Date());

      return {
        id: p.id,
        name: p.name,
        unit: p.unit,
        currentPrice: p.prices[0]?.price || null,
        totalStock,
        batchCount: p.batches.length,
        hasExpiring,
        expiredQuantity: expiredBatches.reduce((s, b) => s + Number(b.quantity), 0),
      };
    });

    res.json({
      totalProducts: report.length,
      totalStockValue: report.reduce((s, p) => s + (Number(p.currentPrice) || 0) * p.totalStock, 0),
      productsWithExpiring: report.filter((p) => p.hasExpiring).length,
      products: report,
    });
  } catch (error) {
    console.error("Inventory report error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function getSupplierDebtReport(req: Request, res: Response) {
  try {
    const suppliers = await prisma.supplier.findMany({
      where: { isActive: true },
      include: {
        debts: { where: { isPaid: false } },
      },
    });

    const report = suppliers.map((s) => ({
      id: s.id,
      name: s.name,
      phone: s.phone,
      totalDebt: s.debts.reduce((sum, d) => sum + Number(d.amount) - Number(d.paidAmount), 0),
      debtCount: s.debts.length,
    }));

    const totalDebt = report.reduce((s, r) => s + r.totalDebt, 0);

    res.json({
      totalDebt,
      supplierCount: report.filter((r) => r.totalDebt > 0).length,
      suppliers: report,
    });
  } catch (error) {
    console.error("Supplier debt report error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}

export async function getDashboard(req: Request, res: Response) {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const [todayTransactions, todayOrders, pendingOrders, expiringBatches, lowStockProducts] = await Promise.all([
      prisma.transaction.aggregate({
        where: { createdAt: { gte: today, lt: tomorrow }, paymentStatus: "PAID" },
        _sum: { finalAmount: true },
        _count: true,
      }),
      prisma.order.aggregate({
        where: { createdAt: { gte: today, lt: tomorrow }, status: { in: ["COMPLETED", "DELIVERED"] } },
        _sum: { totalAmount: true },
        _count: true,
      }),
      prisma.order.count({ where: { status: { in: ["PENDING", "CONFIRMED", "PROCESSING"] } } }),
      prisma.inventoryBatch.count({
        where: {
          quantity: { gt: 0 },
          expiryDate: { lte: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000), not: null },
        },
      }),
      prisma.product.count({
        where: {
          isActive: true,
          batches: { some: { quantity: { gt: 0 } } },
        },
      }),
    ]);

    // Actually compute low stock
    const products = await prisma.product.findMany({
      where: { isActive: true },
      include: {
        batches: { where: { quantity: { gt: 0 } } },
        prices: { orderBy: { effectiveDate: "desc" }, take: 1 },
      },
    });

    const lowStock = products.filter((p) => {
      const total = p.batches.reduce((s, b) => s + Number(b.quantity), 0);
      return total < 5; // threshold for low stock
    }).length;

    res.json({
      todayRevenue: Number(todayTransactions._sum.finalAmount || 0) + Number(todayOrders._sum.totalAmount || 0),
      todayTransactions: (todayTransactions._count || 0) + (todayOrders._count || 0),
      pendingOrders,
      expiringBatches,
      lowStockProducts: lowStock,
    });
  } catch (error) {
    console.error("Dashboard error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
}
