import express from "express";
import { body } from "express-validator";
import {
  changePassword,
  forgotPassword,
  getProfile,
  login,
  logout,
  register,
  updateProfile,
  uploadProfilePhoto
} from "../controllers/authController.js";
import { protect } from "../middleware/authMiddleware.js";
import { uploadMentorPhoto, uploadResume } from "../middleware/uploadMiddleware.js";
import validate from "../middleware/validate.js";

const router = express.Router();

router.post(
  "/register",
  uploadResume.single("resume"),
  [
    body("name").trim().isLength({ min: 2 }).withMessage("Name must be at least 2 characters"),
    body("email").isEmail().withMessage("Please provide a valid email").normalizeEmail(),
    body("password").isLength({ min: 6 }).withMessage("Password must be at least 6 characters"),
    body("role").optional().isIn(["student"]).withMessage("Public registration is only available for students"),
    body("phone").optional().trim().isLength({ max: 20 }).withMessage("Phone is too long"),
    validate
  ],
  register
);

router.post(
  "/login",
  [
    body("email").isEmail().withMessage("Please provide a valid email").normalizeEmail(),
    body("password").notEmpty().withMessage("Password is required"),
    body("role").optional().isIn(["student", "mentor", "admin", "company-admin"]).withMessage("Invalid role"),
    validate
  ],
  login
);

router.post("/logout", protect, logout);
router.get("/profile", protect, getProfile);

router.put(
  "/update-profile",
  [
    protect,
    body("name").optional().trim().isLength({ min: 2 }).withMessage("Name is too short"),
    body("phone").optional().trim().isLength({ max: 20 }).withMessage("Phone is too long"),
    body("profileImage").optional().isString().withMessage("Profile image must be text"),
    body("department").optional().trim(),
    body("github").optional().trim(),
    body("linkedin").optional().trim(),
    body("collegeName").optional().trim(),
    body("yearOfStudy").optional().trim(),
    body("portfolioUrl").optional().trim(),
    body("resumeUrl").optional().trim(),
    validate
  ],
  updateProfile
);

router.put(
  "/change-password",
  [
    protect,
    body("currentPassword").notEmpty().withMessage("Current password is required"),
    body("newPassword").isLength({ min: 6 }).withMessage("New password must be at least 6 characters"),
    validate
  ],
  changePassword
);

router.put("/profile-photo", protect, uploadMentorPhoto.single("profilePhoto"), uploadProfilePhoto);

router.post(
  "/forgot-password",
  [body("email").isEmail().withMessage("Please provide a valid email").normalizeEmail(), validate],
  forgotPassword
);

export default router;
