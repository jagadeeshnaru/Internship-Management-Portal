import mongoose from "mongoose";

const reportSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    workDone: { type: String, trim: true, default: "" },
    workSummary: { type: String, trim: true, default: "" },
    reportDate: { type: Date, default: Date.now },
    hoursWorked: { type: Number, required: [true, "Hours worked is required"], min: 0 },
    learnings: { type: String, trim: true, default: "" },
    challengesFaced: { type: String, trim: true, default: "" },
    issuesFaced: { type: String, trim: true, default: "" },
    remarks: { type: String, trim: true, default: "" },
    planForTomorrow: { type: String, trim: true, default: "" },
    taskSummary: { type: String, trim: true, default: "" },
    files: { type: [String], default: [] },
    submittedAt: { type: Date, default: Date.now },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "changes-requested", "submitted"],
      default: "pending"
    },
    mentorComment: { type: String, trim: true, default: "" }
  },
  { timestamps: true, collection: "reports" }
);

const Report = mongoose.model("Report", reportSchema);

export default Report;
