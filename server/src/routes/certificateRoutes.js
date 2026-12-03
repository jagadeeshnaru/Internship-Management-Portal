import express from "express";
import { approveCertificate, createCertificate, getCertificates, verifyCertificate } from "../controllers/certificateController.js";
import { authorize, protect } from "../middleware/authMiddleware.js";
import { uploadSignatureImage } from "../middleware/uploadMiddleware.js";

const router = express.Router();

router.get("/", protect, getCertificates);
router.post("/", protect, authorize("admin", "company-admin"), uploadSignatureImage.single("signatureImage"), createCertificate);
router.put("/:id/approve", protect, authorize("admin", "company-admin"), approveCertificate);
router.get("/verify/:id", verifyCertificate);

export default router;
