import { Router } from "express";
import { addBatch, getBatches, updateBatch, getExpiringProducts } from "../controllers/inventory.controller";
import { auth } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { inventoryBatchSchema } from "../types/schemas";

const router = Router();

router.get("/", auth(["OWNER", "STAFF", "CASHIER"]), getBatches);
router.post("/", auth(["OWNER", "STAFF"]), validate(inventoryBatchSchema), addBatch);
router.put("/:id", auth(["OWNER", "STAFF"]), updateBatch);
router.get("/expiring", auth(["OWNER", "STAFF"]), getExpiringProducts);

export default router;
