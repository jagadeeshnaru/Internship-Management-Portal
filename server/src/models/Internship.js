import mongoose from "mongoose";

const internshipSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true
    },
    mentor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    },
    company: {
      type: String,
      required: [true, "Company is required"],
      trim: true
    },
    domain: {
      type: String,
      required: [true, "Internship domain is required"],
      trim: true
    },
    duration: {
      type: String,
      required: [true, "Internship duration is required"],
      trim: true
    },
    status: {
      type: String,
      enum: ["assigned", "active", "completed", "on-hold", "pending-completion"],
      default: "assigned"
    },
    startDate: {
      type: Date,
      required: [true, "Start date is required"]
    },
    endDate: {
      type: Date,
      required: [true, "End date is required"]
    },
    notes: {
      type: String,
      trim: true,
      default: ""
    },
    mentorRemarks: {
      type: String,
      trim: true,
      default: ""
    },
    evaluationGrade: {
      type: String,
      trim: true,
      default: ""
    },
    completedAt: {
      type: Date
    },
    completedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    },
    completedByRole: {
      type: String
    }
  },
  { timestamps: true, collection: "internships" }
);

const Internship = mongoose.model("Internship", internshipSchema);

export default Internship;
