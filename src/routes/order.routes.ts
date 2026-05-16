import { Router } from "express";
import { createOrder, getOrders, getOrder, updateOrderStatus } from "../controllers/order.controller";
import { auth } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { orderSchema, updateOrderStatusSchema } from "../types/schemas";

const router = Router();

router.post("/", auth(), validate(orderSchema), createOrder);
router.get("/", auth(), getOrders);
router.get("/:id", auth(), getOrder);
router.put("/:id/status", auth(["OWNER", "STAFF", "CASHIER"]), validate(updateOrderStatusSchema), updateOrderStatus);

export default router;
