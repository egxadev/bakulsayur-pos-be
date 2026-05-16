import { Router } from "express";
import { createTransaction, getTransactions, getTransaction } from "../controllers/transaction.controller";
import { auth } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { transactionSchema } from "../types/schemas";

const router = Router();

router.post("/", auth(["OWNER", "CASHIER"]), validate(transactionSchema), createTransaction);
router.get("/", auth(["OWNER", "CASHIER"]), getTransactions);
router.get("/:id", auth(["OWNER", "CASHIER"]), getTransaction);

export default router;
