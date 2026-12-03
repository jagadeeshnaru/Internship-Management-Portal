import express from "express";
import { body } from "express-validator";
import {
  createPerformanceReview,
  getPerformanceReviews,
  updatePerformanceReview
} from "../controllers/performanceController.js";
import { authorize, protect } from "../middleware/authMiddleware.js";
import validate from "../middleware/validate.js";

const router = express.Router();

router.get("/", protect, getPerformanceReviews);
router.post(
  "/",
  [
    protect,
    authorize("admin", "company-admin", "mentor"),
    body("studentId").isMongoId().withMessage("Student is required"),
    body("remarks").optional().trim(),
    validate
  ],
  createPerformanceReview
);
router.put("/:id", protect, authorize("admin", "company-admin", "mentor"), updatePerformanceReview);

export default router;
