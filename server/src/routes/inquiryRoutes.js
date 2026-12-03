import express from "express";
import { authorize, protect } from "../middleware/authMiddleware.js";
import {
  createInquiry,
  getInquiries,
  updateInquiryStatus,
  deleteInquiry
} from "../controllers/inquiryController.js";

const router = express.Router();

// Create inquiry - public (no auth needed)
router.post("/", createInquiry);

// Get all inquiries - admin only
router.get("/", protect, authorize("admin", "company-admin"), getInquiries);

// Update inquiry status - admin only
router.put("/:id/status", protect, authorize("admin", "company-admin"), updateInquiryStatus);

// Delete inquiry - admin only
router.delete("/:id", protect, authorize("admin", "company-admin"), deleteInquiry);

export default router;
