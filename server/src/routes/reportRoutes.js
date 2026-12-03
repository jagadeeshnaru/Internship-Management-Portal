import express from "express";
import { body } from "express-validator";
import { createReport, getReports, reviewReport, updateReport } from "../controllers/reportController.js";
import { authorize, protect } from "../middleware/authMiddleware.js";
import { uploadWorkFile } from "../middleware/uploadMiddleware.js";
import validate from "../middleware/validate.js";

const router = express.Router();

router.get("/", protect, getReports);
router.post(
  "/",
  [
    protect,
    authorize("student"),
    uploadWorkFile.array("files", 4),
    body("workDone")
      .custom((value, { req }) => Boolean(value || req.body.workSummary || req.body.learnings))
      .withMessage("Learnings or work done is required"),
    body("workSummary").optional().trim(),
    body("hoursWorked").isFloat({ min: 0 }).withMessage("Hours worked must be valid"),
    validate
  ],
  createReport
);
router.put("/:id", protect, authorize("student"), uploadWorkFile.array("files", 4), updateReport);
router.put("/:id/review", protect, authorize("admin", "company-admin", "mentor"), reviewReport);

export default router;
