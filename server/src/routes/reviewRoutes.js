import express from "express";
import { authorize, protect } from "../middleware/authMiddleware.js";
import { createReview, getApprovedReviews } from "../controllers/reviewController.js";

const router = express.Router();

// Public route to fetch approved, high-rating reviews for the landing page
router.get("/approved", getApprovedReviews);

// Student route to submit a feedback review
router.post("/", protect, authorize("student"), createReview);

export default router;
