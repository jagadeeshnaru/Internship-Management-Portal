import mongoose from "mongoose";

const meetingSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: "" },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    studentIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    mentorId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    mentorIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    scheduledAt: { type: Date, required: true },
    meetingLink: { type: String, trim: true, default: "" },
    status: {
      type: String,
      enum: ["Upcoming", "Completed", "Cancelled"],
      default: "Upcoming"
    },
    type: {
      type: String,
      enum: ["meeting", "interview", "review"],
      default: "meeting"
    }
  },
  { timestamps: true, collection: "meetings" }
);

const Meeting = mongoose.model("Meeting", meetingSchema);

export default Meeting;
