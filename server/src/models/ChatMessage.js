import mongoose from "mongoose";

const chatMessageSchema = new mongoose.Schema(
  {
    internship: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Internship"
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    message: {
      type: String,
      required: [true, "Message text is required"],
      trim: true
    }
  },
  { timestamps: true }
);

// Delete messages automatically after 3 days (3 * 24 * 60 * 60 = 259200 seconds)
chatMessageSchema.index({ createdAt: 1 }, { expireAfterSeconds: 259200 });

const ChatMessage = mongoose.model("ChatMessage", chatMessageSchema);

export default ChatMessage;
