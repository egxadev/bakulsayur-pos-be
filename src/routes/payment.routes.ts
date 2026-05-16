import { Router } from "express";
import { createPayment, checkPaymentStatus, confirmPayment, getPayments } from "../controllers/payment.controller";
import { auth } from "../middleware/auth";

const router = Router();

router.post("/", auth(), createPayment);
router.get("/", auth(["OWNER", "CASHIER"]), getPayments);
router.get("/:refId", auth(), checkPaymentStatus);
router.put("/:id/confirm", auth(["OWNER", "CASHIER"]), confirmPayment);

export default router;
