import express from "express";
import { getAdminDashboard, getUsers, removeUser, updateUser } from "../controllers/userController.js";
import { authorize, protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/admin-dashboard", protect, authorize("admin", "company-admin"), getAdminDashboard);
router.get("/", protect, authorize("admin", "company-admin", "mentor"), getUsers);
router.put("/:id", protect, authorize("admin", "company-admin"), updateUser);
router.delete("/:id", protect, authorize("admin", "company-admin"), removeUser);

export default router;
