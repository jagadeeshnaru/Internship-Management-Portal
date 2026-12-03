import express from "express";
import { body } from "express-validator";
import {
  getMentorAssignedStudentById,
  getMentorAssignedStudents,
  getStudentDashboard,
  getStudentProfile,
  registerStudent,
  updateStudentProfile,
  uploadStudentResume
} from "../controllers/studentController.js";
import { authorize, protect } from "../middleware/authMiddleware.js";
import { uploadResume } from "../middleware/uploadMiddleware.js";
import validate from "../middleware/validate.js";

const router = express.Router();

router.get("/mentor/assigned", protect, authorize("mentor"), getMentorAssignedStudents);
router.get("/mentor/assigned/:id", protect, authorize("mentor"), getMentorAssignedStudentById);
router.get("/dashboard", protect, authorize("student"), getStudentDashboard);

router.post(
  "/register",
  [
    protect,
    body("name").optional().trim().isLength({ min: 2 }).withMessage("Name is too short"),
    body("email").optional().isEmail().withMessage("Please provide a valid email"),
    body("phone").optional().trim().isLength({ max: 20 }).withMessage("Phone is too long"),
    body("rollNumber").optional().trim(),
    body("department").optional().trim(),
    body("college").optional().trim(),
    body("branch").optional().trim(),
    body("internshipDomain").optional().trim(),
    body("assignedMentor").optional().trim(),
    body("joiningDate").optional({ checkFalsy: true }).isISO8601().withMessage("Joining date must be valid"),
    validate
  ],
  registerStudent
);

router.get("/profile", protect, getStudentProfile);
router.put(
  "/profile",
  [
    protect,
    body("name").optional().trim().isLength({ min: 2 }).withMessage("Name is too short"),
    body("phone").optional().trim().isLength({ max: 20 }).withMessage("Phone is too long"),
    body("email").optional().isEmail().withMessage("Please provide a valid email"),
    body("college").optional().trim(),
    body("branch").optional().trim(),
    body("year").optional().trim(),
    body("internshipDomain").optional().trim(),
    body("assignedMentor").optional().trim(),
    body("joiningDate").optional({ checkFalsy: true }).isISO8601().withMessage("Joining date must be valid"),
    body("github").optional().trim(),
    body("linkedin").optional().trim(),
    body("portfolioUrl").optional().trim(),
    validate
  ],
  updateStudentProfile
);
router.post("/resume", protect, uploadResume.single("resume"), uploadStudentResume);

export default router;
