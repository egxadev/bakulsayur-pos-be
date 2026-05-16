import { Router } from "express";
import {
  createSupplier, getSuppliers, getSupplier, updateSupplier, deleteSupplier,
  addDebt, payDebt, getDebts,
} from "../controllers/supplier.controller";
import { auth } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { supplierSchema, supplierDebtSchema, debtPaymentSchema } from "../types/schemas";

const router = Router();

router.get("/", auth(["OWNER", "STAFF"]), getSuppliers);
router.post("/", auth(["OWNER"]), validate(supplierSchema), createSupplier);
router.get("/:id", auth(["OWNER", "STAFF"]), getSupplier);
router.put("/:id", auth(["OWNER"]), updateSupplier);
router.delete("/:id", auth(["OWNER"]), deleteSupplier);
router.post("/debt", auth(["OWNER"]), validate(supplierDebtSchema), addDebt);
router.post("/debt/pay", auth(["OWNER"]), validate(debtPaymentSchema), payDebt);
router.get("/debt/list", auth(["OWNER"]), getDebts);

export default router;
