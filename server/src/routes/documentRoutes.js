import express from "express";
import { body, query } from "express-validator";
import {
  createDocument,
  deleteDocument,
  downloadDocument,
  getDocumentVault,
  updateDocument
} from "../controllers/documentController.js";
import { authorize, protect } from "../middleware/authMiddleware.js";
import { uploadWorkFile } from "../middleware/uploadMiddleware.js";
import validate from "../middleware/validate.js";

const sectionValues = [
  "Offer Letter",
  "Resume",
  "Internship Documents",
  "Task Attachments",
  "Certificates",
  "Completion Letter"
];

const router = express.Router();

router.get(
  "/",
  [
    protect,
    query("page").optional().isInt({ min: 1 }).withMessage("Page must be positive"),
    query("limit").optional().isInt({ min: 1, max: 50 }).withMessage("Limit must be between 1 and 50"),
    query("section").optional({ checkFalsy: true }).isIn(sectionValues).withMessage("Invalid document section"),
    query("status").optional({ checkFalsy: true }).isIn(["Pending", "Verified", "Rejected"]).withMessage("Invalid document status"),
    validate
  ],
  getDocumentVault
);

router.post(
  "/",
  [
    protect,
    authorize("student", "mentor", "admin", "company-admin"),
    uploadWorkFile.single("document"),
    body("section").isIn(sectionValues).withMessage("Invalid document section"),
    body("title").trim().isLength({ min: 2 }).withMessage("Document title is required"),
    body("studentId").optional().isMongoId().withMessage("Invalid student"),
    validate
  ],
  createDocument
);

router.put(
  "/:id",
  [
    protect,
    uploadWorkFile.single("document"),
    body("section").optional().isIn(sectionValues).withMessage("Invalid document section"),
    body("title").optional().trim().isLength({ min: 2 }).withMessage("Document title is too short"),
    body("status").optional().isIn(["Pending", "Verified", "Rejected"]).withMessage("Invalid document status"),
    validate
  ],
  updateDocument
);

router.delete("/:id", protect, deleteDocument);
router.get("/:id/download", protect, downloadDocument);

export default router;
