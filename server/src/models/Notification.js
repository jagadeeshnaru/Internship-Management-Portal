import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: [
        "Task Assigned",
        "Task Deadline Reminder",
        "Attendance Alert",
        "Meeting Reminder",
        "Performance Feedback",
        "Internship Completed",
        "General Announcement"
      ],
      default: "General Announcement"
    },
    audience: {
      type: String,
      enum: ["all", "student", "mentor", "admin", "company-admin"],
      default: "all"
    },
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    sentBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    relatedEntity: {
      type: {
        type: String,
        trim: true,
        default: ""
      },
      id: { type: mongoose.Schema.Types.ObjectId }
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    scheduledAt: { type: Date },
    sentAt: { type: Date },
    deliveryStatus: {
      type: String,
      enum: ["Scheduled", "Sent", "Read"],
      default: "Sent"
    }
  },
  { timestamps: true, collection: "notifications" }
);

const Notification = mongoose.model("Notification", notificationSchema);

export default Notification;
