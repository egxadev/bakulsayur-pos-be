import { Router } from "express";
import { register, login, getProfile, createStaff, listUsers } from "../controllers/auth.controller";
import { auth } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { registerSchema, loginSchema } from "../types/schemas";

const router = Router();

router.post("/register", validate(registerSchema), register);
router.post("/login", validate(loginSchema), login);
router.get("/profile", auth(), getProfile);
router.post("/staff", auth(["OWNER"]), validate(registerSchema), createStaff);
router.get("/users", auth(["OWNER"]), listUsers);

export default router;
