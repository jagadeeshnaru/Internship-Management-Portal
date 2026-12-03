import express from "express";
import { body } from "express-validator";
import { getWebsiteConfig, updateWebsiteConfig } from "../controllers/settingsController.js";
import { authorize, protect } from "../middleware/authMiddleware.js";
import validate from "../middleware/validate.js";

const router = express.Router();

router.get("/website", getWebsiteConfig);
router.put(
  "/website",
  [
    protect,
    authorize("admin", "company-admin"),
    body("showLandingPage").isBoolean().withMessage("Landing page setting must be true or false"),
    validate
  ],
  updateWebsiteConfig
);

export default router;
