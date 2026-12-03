import express from "express";
import { body } from "express-validator";
import { protect } from "../middleware/authMiddleware.js";
import validate from "../middleware/validate.js";
import { getChatConversation, sendChatMessage } from "../controllers/chatController.js";

const router = express.Router();

router.get("/", protect, getChatConversation);
router.post(
  "/",
  [
    protect,
    body("message").trim().notEmpty().withMessage("Message is required"),
    validate
  ],
  sendChatMessage
);

export default router;
