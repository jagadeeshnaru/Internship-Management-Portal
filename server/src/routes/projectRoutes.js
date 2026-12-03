import express from "express";
import { authorize, protect } from "../middleware/authMiddleware.js";
import { uploadProjectPhoto } from "../middleware/uploadMiddleware.js";
import {
  getProjects,
  createProject,
  updateProject,
  deleteProject,
  selectProject,
  deselectProject,
  getProjectStudents,
  addStudentToProject,
  removeStudentFromProject,
  createProjectOrder,
  verifyProjectPayment,
  createProjectQRCode,
  simulateQRPayment,
  checkOrderStatus,
  cancelPayment,
  retryPayment,
  getPendingApplication,
  getStudentPaymentHistory,
  getAllPaymentsForAdmin,
  getPaymentAnalyticsForAdmin,
  getRazorpayKey
} from "../controllers/projectController.js";

const router = express.Router();

// Payment management routes
router.get("/razorpay-key", protect, getRazorpayKey);
router.post("/create-order", protect, authorize("student"), createProjectOrder);
router.post("/verify-payment", protect, authorize("student"), verifyProjectPayment);
router.post("/create-qr", protect, authorize("student"), createProjectQRCode);
router.post("/simulate-qr-payment", protect, authorize("student"), simulateQRPayment);
router.post("/check-order-status", protect, authorize("student"), checkOrderStatus);
router.post("/cancel-payment", protect, authorize("student"), cancelPayment);
router.post("/retry-payment", protect, authorize("student"), retryPayment);
router.get("/my-pending-application", protect, authorize("student"), getPendingApplication);
router.get("/payments/my-history", protect, authorize("student"), getStudentPaymentHistory);
router.get("/payments/admin/all", protect, authorize("admin", "company-admin"), getAllPaymentsForAdmin);
router.get("/payments/admin/analytics", protect, authorize("admin", "company-admin"), getPaymentAnalyticsForAdmin);

// Get all projects - any authenticated user
router.get("/", protect, getProjects);

// Select / Deselect projects - student only
router.post("/:id/select", protect, authorize("student"), selectProject);
router.post("/deselect", protect, authorize("student"), deselectProject);

// Student listing and assignment (Admin / Mentor)
router.get("/:id/students", protect, authorize("admin", "company-admin", "mentor"), getProjectStudents);
router.post("/:id/add-student", protect, authorize("admin", "company-admin"), addStudentToProject);
router.post("/:id/remove-student", protect, authorize("admin", "company-admin"), removeStudentFromProject);

// Create, Update, Delete projects - admin only
router.post("/", protect, authorize("admin", "company-admin"), uploadProjectPhoto.single("image"), createProject);
router.put("/:id", protect, authorize("admin", "company-admin"), uploadProjectPhoto.single("image"), updateProject);
router.delete("/:id", protect, authorize("admin", "company-admin"), deleteProject);

export default router;
