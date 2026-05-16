import { Router } from "express";
import {
  getSalesReport, getProfitReport, getTopProducts,
  getInventoryReport, getSupplierDebtReport, getDashboard,
} from "../controllers/report.controller";
import { auth } from "../middleware/auth";

const router = Router();

router.get("/sales", auth(["OWNER"]), getSalesReport);
router.get("/profit", auth(["OWNER"]), getProfitReport);
router.get("/top-products", auth(["OWNER"]), getTopProducts);
router.get("/inventory", auth(["OWNER", "STAFF"]), getInventoryReport);
router.get("/supplier-debt", auth(["OWNER"]), getSupplierDebtReport);
router.get("/dashboard", auth(["OWNER", "STAFF", "CASHIER"]), getDashboard);

export default router;
