import mongoose from "mongoose";

const taskSubmissionSchema = new mongoose.Schema(
  {
    task: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Task",
      required: [true, "Task reference is required"]
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Student reference is required"]
    },
    summary: {
      type: String,
      trim: true,
      default: ""
    },
    fileUrl: {
      type: String,
      trim: true,
      default: ""
    },
    files: {
      type: [String],
      default: []
    },
    fileName: {
      type: String,
      trim: true,
      default: ""
    },
    status: {
      type: String,
      enum: ["Submitted", "Under Review", "Approved", "Rejected", "Revision Requested", "Pending"],
      default: "Submitted"
    },
    comments: {
      type: String,
      trim: true,
      default: ""
    },
    submittedAt: {
      type: Date,
      default: Date.now
    }
  },
  { timestamps: true, collection: "taskSubmissions" }
);

const TaskSubmission = mongoose.model("TaskSubmission", taskSubmissionSchema);

export default TaskSubmission;
