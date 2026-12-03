import express from "express";
import { body } from "express-validator";
import {
  createNotification,
  getNotifications,
  markNotificationRead,
  updateNotification,
  deleteNotification
} from "../controllers/notificationController.js";
import { authorize, protect } from "../middleware/authMiddleware.js";
import validate from "../middleware/validate.js";

const router = express.Router();

router.get("/", protect, getNotifications);
router.put("/:id/read", protect, markNotificationRead);
router.delete("/:id", protect, deleteNotification);
router.put("/:id", protect, authorize("admin", "company-admin", "mentor"), updateNotification);
router.post(
  "/",
  [
    protect,
    authorize("admin", "company-admin", "mentor"),
    body("title").trim().notEmpty().withMessage("Title is required"),
    body("message").trim().notEmpty().withMessage("Message is required"),
    validate
  ],
  createNotification
);

export default router;
