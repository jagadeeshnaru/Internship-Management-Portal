import express from "express";
import { body } from "express-validator";
import {
  assignInternship,
  getInternships,
  updateInternship,
  deleteInternship,
  completeInternship
} from "../controllers/internshipController.js";
import { authorize, protect } from "../middleware/authMiddleware.js";
import validate from "../middleware/validate.js";

const router = express.Router();

router.post(
  "/assign",
  [
    protect,
    authorize("admin"),
    body("student").isMongoId().withMessage("Student is required"),
    body("mentor").optional({ checkFalsy: true }).isMongoId().withMessage("Mentor must be valid"),
    body("company").trim().notEmpty().withMessage("Company is required"),
    body("domain").trim().notEmpty().withMessage("Internship domain is required"),
    body("duration").trim().notEmpty().withMessage("Duration is required"),
    body("startDate").isISO8601().withMessage("Start date is required"),
    body("endDate").isISO8601().withMessage("End date is required"),
    validate
  ],
  assignInternship
);

router.get("/internships", protect, getInternships);

router.put(
  "/update-internship/:id?",
  [
    protect,
    authorize("admin", "mentor"),
    body("status").optional().isIn(["assigned", "active", "completed", "on-hold", "pending", "cancelled", "pending-completion"]).withMessage("Invalid status"),
    validate
  ],
  updateInternship
);

router.put(
  "/complete/:id",
  [
    protect,
    authorize("admin", "company-admin", "mentor"),
    validate
  ],
  completeInternship
);

router.delete("/delete-internship/:id", protect, authorize("admin"), deleteInternship);

export default router;
