import mongoose from "mongoose";

const studentSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true
    },
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      lowercase: true,
      trim: true
    },
    phone: {
      type: String,
      trim: true,
      default: ""
    },
    rollNumber: {
      type: String,
      trim: true,
      default: ""
    },
    internId: {
      type: String,
      trim: true,
      default: "",
      index: true
    },
    department: {
      type: String,
      trim: true,
      default: ""
    },
    college: {
      type: String,
      trim: true,
      default: ""
    },
    branch: {
      type: String,
      trim: true,
      default: ""
    },
    skills: {
      type: [String],
      default: []
    },
    internshipPreferences: {
      type: [String],
      default: []
    },
    internshipDomain: {
      type: String,
      trim: true,
      default: ""
    },
    assignedMentor: {
      type: String,
      trim: true,
      default: ""
    },
    joiningDate: {
      type: Date
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project"
    },
    paymentStatus: {
      type: String,
      enum: ["none", "unpaid", "pending-verification", "paid"],
      default: "none"
    },
    transactionId: {
      type: String,
      default: ""
    },
    pendingProject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      default: null
    },
    applicationStatus: {
      type: String,
      enum: ["none", "pending_payment", "active", "payment_failed"],
      default: "none"
    },
    resume: {
      originalName: { type: String, default: "" },
      fileName: { type: String, default: "" },
      path: { type: String, default: "" },
      mimetype: { type: String, default: "" },
      size: { type: Number, default: 0 },
      uploadedAt: { type: Date }
    },
    technicalSkills: {
      type: [String],
      default: []
    },
    softSkills: {
      type: [String],
      default: []
    },
    customSkills: {
      type: [String],
      default: []
    },
    cgpa: {
      type: Number,
      min: 0,
      max: 10
    },
    projectsCompleted: [
      {
        title: { type: String, trim: true },
        description: { type: String, trim: true },
        technologiesUsed: { type: [String], default: [] },
        githubUrl: { type: String, trim: true, default: "" },
        liveUrl: { type: String, trim: true, default: "" }
      }
    ],
    emergencyContact: {
      name: { type: String, trim: true },
      relationship: { type: String, trim: true },
      phone: { type: String, trim: true },
      alternatePhone: { type: String, trim: true, default: "" }
    },
    interestedDomains: {
      type: [String],
      default: []
    }
  },
  { timestamps: true, collection: "students" }
);

const Student = mongoose.model("Student", studentSchema);

export default Student;
