import mongoose from "mongoose";

const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, "Task title is required"], trim: true },
    description: { type: String, trim: true, default: "" },
    instructions: { type: String, trim: true, default: "" },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    deadline: { type: Date, required: [true, "Task deadline is required"] },
    status: {
      type: String,
      enum: ["Assigned", "In Progress", "Submitted", "Under Review", "Approved", "Rejected", "Revision Requested", "Pending"],
      default: "Assigned"
    },
    priority: {
      type: String,
      enum: ["Low", "Medium", "High", "Urgent"],
      default: "Medium"
    },
    comments: { type: String, trim: true, default: "" },
    attachments: { type: [String], default: [] },
    latestSubmission: { type: mongoose.Schema.Types.ObjectId, ref: "TaskSubmission" }
  },
  { timestamps: true, collection: "tasks" }
);

const Task = mongoose.model("Task", taskSchema);

export default Task;
