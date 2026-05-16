import { Router } from "express";
import {
  createProduct, getProducts, getProduct, updateProduct, deleteProduct,
  setProductPrice, getPriceHistory,
} from "../controllers/product.controller";
import { auth } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { productSchema, productPriceSchema } from "../types/schemas";

const router = Router();

router.get("/", getProducts);
router.get("/:id", getProduct);
router.post("/", auth(["OWNER", "STAFF"]), validate(productSchema), createProduct);
router.put("/:id", auth(["OWNER", "STAFF"]), updateProduct);
router.delete("/:id", auth(["OWNER"]), deleteProduct);
router.post("/price", auth(["OWNER"]), validate(productPriceSchema), setProductPrice);
router.get("/:id/prices", getPriceHistory);

export default router;
