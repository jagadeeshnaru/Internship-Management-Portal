import express from "express";
import { body } from "express-validator";
import {
  createTask,
  getTaskSubmissions,
  getTasks,
  startTask,
  submitTask,
  taskAnalytics,
  updateTask,
  updateTaskSubmission,
  reviewSubmission
} from "../controllers/taskController.js";
import { authorize, protect } from "../middleware/authMiddleware.js";
import { uploadWorkFile } from "../middleware/uploadMiddleware.js";
import validate from "../middleware/validate.js";

const router = express.Router();

router.get("/", protect, getTasks);
router.get("/submissions", protect, getTaskSubmissions);
router.get("/analytics", protect, authorize("admin", "company-admin", "mentor"), taskAnalytics);
router.post(
  "/",
  [
    protect,
    authorize("admin", "company-admin", "mentor"),
    uploadWorkFile.array("files", 5),
    body("title").trim().notEmpty().withMessage("Task title is required"),
    body("assignedTo").custom((value) => {
      const assignedTo = Array.isArray(value) ? value : (() => {
        try {
          return JSON.parse(value);
        } catch {
          return String(value || "").split(",");
        }
      })();

      if (!Array.isArray(assignedTo) || !assignedTo.length || assignedTo.some((id) => !/^[a-f\d]{24}$/i.test(String(id).trim()))) {
        throw new Error("Select at least one valid intern");
      }

      return true;
    }),
    body("deadline").isISO8601().withMessage("Deadline is required"),
    validate
  ],
  createTask
);
router.put("/:id", protect, authorize("admin", "company-admin", "mentor"), uploadWorkFile.single("file"), updateTask);
router.put("/:id/review", protect, authorize("admin", "company-admin", "mentor"), reviewSubmission);
router.put("/submissions/:submissionId", protect, authorize("student"), uploadWorkFile.array("files", 5), updateTaskSubmission);
router.put("/:id/start", protect, authorize("student"), startTask);
router.post("/:id/submit", protect, authorize("student"), uploadWorkFile.array("files", 5), submitTask);

export default router;
