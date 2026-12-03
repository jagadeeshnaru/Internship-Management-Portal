import express from "express";
import {
  assignMentor,
  createMentor,
  deleteMentor,
  getMentorById,
  getMentorDashboard,
  getMentors,
  getMentorStats,
  notifyMentor,
  updateMentor,
  uploadMentorResume
} from "../controllers/mentorController.js";
import { authorize, protect } from "../middleware/authMiddleware.js";
import { uploadMentorPhoto, uploadResume } from "../middleware/uploadMiddleware.js";

const router = express.Router();

router.use(protect);

router.get("/dashboard", authorize("mentor"), getMentorDashboard);
router.post("/resume", authorize("mentor"), uploadResume.single("resume"), uploadMentorResume);

router.use(authorize("admin"));
router.get("/stats", getMentorStats);
router.get("/", getMentors);
router.post("/", uploadMentorPhoto.single("profilePhoto"), createMentor);
router.get("/:id", getMentorById);
router.put("/:id", uploadMentorPhoto.single("profilePhoto"), updateMentor);
router.delete("/:id", deleteMentor);
router.put("/:id/assign", assignMentor);
router.post("/:id/notify", notifyMentor);

export default router;
