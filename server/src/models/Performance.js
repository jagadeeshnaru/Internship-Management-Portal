import mongoose from "mongoose";

const performanceSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    mentorId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    mentorFeedback: { type: String, trim: true, default: "" },
    rating: { type: Number, min: 1, max: 10 },
    scores: {
      technicalSkills: { type: Number, min: 1, max: 10, default: 1 },
      communicationSkills: { type: Number, min: 1, max: 10, default: 1 },
      taskCompletion: { type: Number, min: 1, max: 10, default: 1 },
      problemSolving: { type: Number, min: 1, max: 10, default: 1 },
      teamCollaboration: { type: Number, min: 1, max: 10, default: 1 },
      professionalism: { type: Number, min: 1, max: 10, default: 1 }
    },
    remarks: { type: String, trim: true, default: "" },
    suggestions: { type: String, trim: true, default: "" },
    improvementAreas: { type: String, trim: true, default: "" },
    totalScore: { type: Number, min: 0, max: 100, default: 0 },
    grade: { type: String, trim: true, default: "C" },
    progressPercentage: { type: Number, min: 0, max: 100, default: 0 },
    analytics: {
      taskCompletion: { type: Number, min: 0, max: 100, default: 0 },
      attendanceScore: { type: Number, min: 0, max: 100, default: 0 },
      reportQuality: { type: Number, min: 0, max: 100, default: 0 }
    },
    reviewDate: { type: Date, default: Date.now }
  },
  { timestamps: true, collection: "performance" }
);

const Performance = mongoose.model("Performance", performanceSchema);

export default Performance;
