import express from "express";
import { createMeeting, deleteMeeting, getMeetings, updateMeeting } from "../controllers/meetingController.js";
import { authorize, protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/", protect, getMeetings);
router.post("/", protect, authorize("admin", "company-admin", "mentor"), createMeeting);
router.put("/:id", protect, authorize("admin", "company-admin", "mentor"), updateMeeting);
router.delete("/:id", protect, authorize("admin", "company-admin", "mentor"), deleteMeeting);

export default router;
