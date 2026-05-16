import { Router } from "express";
import { createExpense, getExpenses, deleteExpense, getExpenseCategories } from "../controllers/expense.controller";
import { auth } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { expenseSchema } from "../types/schemas";

const router = Router();

router.get("/", auth(["OWNER"]), getExpenses);
router.post("/", auth(["OWNER"]), validate(expenseSchema), createExpense);
router.delete("/:id", auth(["OWNER"]), deleteExpense);
router.get("/categories", auth(["OWNER"]), getExpenseCategories);

export default router;
