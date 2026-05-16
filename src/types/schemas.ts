import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  phone: z.string().optional(),
  address: z.string().optional(),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

export const productSchema = z.object({
  name: z.string().min(2),
  description: z.string().optional(),
  image: z.string().optional(),
  unit: z.enum(["PCS", "KG", "GRAM", "ONS", "SACHET"]),
  isActive: z.boolean().optional(),
});

export const productPriceSchema = z.object({
  productId: z.string(),
  price: z.coerce.number().positive(),
  purchasePrice: z.coerce.number().positive().optional(),
  effectiveDate: z.string().datetime().optional(),
});

export const inventoryBatchSchema = z.object({
  productId: z.string(),
  quantity: z.coerce.number().positive(),
  unit: z.enum(["PCS", "KG", "GRAM", "ONS", "SACHET"]),
  purchasePrice: z.coerce.number().positive(),
  supplierId: z.string().optional(),
  expiryDate: z.string().datetime().optional(),
  notes: z.string().optional(),
});

export const transactionItemSchema = z.object({
  productId: z.string(),
  quantity: z.coerce.number().positive(),
  unit: z.enum(["PCS", "KG", "GRAM", "ONS", "SACHET"]),
  isEceran: z.boolean().optional(),
  eceranNominal: z.coerce.number().positive().optional(),
});

export const transactionSchema = z.object({
  items: z.array(transactionItemSchema).min(1),
  discount: z.coerce.number().min(0).optional(),
  paymentMethod: z.enum(["CASH", "QRIS"]),
  notes: z.string().optional(),
});

export const orderItemSchema = z.object({
  productId: z.string(),
  quantity: z.coerce.number().positive(),
  unit: z.enum(["PCS", "KG", "GRAM", "ONS", "SACHET"]),
  isEceran: z.boolean().optional(),
  eceranNominal: z.coerce.number().positive().optional(),
});

export const orderSchema = z.object({
  items: z.array(orderItemSchema).min(1),
  orderType: z.enum(["DELIVERY", "PICKUP"]),
  deliveryAddress: z.string().optional(),
  deliveryDate: z.string().optional(),
  notes: z.string().optional(),
});

export const supplierSchema = z.object({
  name: z.string().min(2),
  phone: z.string().optional(),
  address: z.string().optional(),
  notes: z.string().optional(),
});

export const supplierDebtSchema = z.object({
  supplierId: z.string(),
  amount: z.coerce.number().positive(),
  description: z.string().optional(),
  dueDate: z.string().datetime().optional(),
});

export const debtPaymentSchema = z.object({
  debtId: z.string(),
  amount: z.coerce.number().positive(),
});

export const expenseSchema = z.object({
  category: z.string().min(1),
  description: z.string().min(1),
  amount: z.coerce.number().positive(),
  expenseDate: z.string().datetime().optional(),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum(["PENDING", "CONFIRMED", "PROCESSING", "READY", "DELIVERING", "DELIVERED", "COMPLETED", "CANCELLED"]),
  cancellationReason: z.string().optional(),
});
