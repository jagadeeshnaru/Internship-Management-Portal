import express from "express";
import {
  attendanceAnalytics,
  checkIn,
  checkOut,
  createLeaveRequest,
  getAttendance,
  getLeaveRequests,
  reviewLeaveRequest
} from "../controllers/attendanceController.js";
import { authorize, protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/", protect, getAttendance);
router.get("/analytics", protect, authorize("admin", "company-admin", "mentor"), attendanceAnalytics);
router.get("/leave-requests", protect, getLeaveRequests);
router.post("/leave-requests", protect, authorize("student"), createLeaveRequest);
router.put("/leave-requests/:id/review", protect, authorize("admin", "company-admin", "mentor"), reviewLeaveRequest);
router.post("/check-in", protect, authorize("student"), checkIn);
router.post("/check-out", protect, authorize("student"), checkOut);

export default router;
