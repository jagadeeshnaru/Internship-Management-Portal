import mongoose from "mongoose";

const mentorSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true
    },
    mentorId: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    fullName: {
      type: String,
      required: [true, "Full name is required"],
      trim: true
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      lowercase: true,
      trim: true
    },
    mobileNumber: {
      type: String,
      trim: true,
      default: ""
    },
    companyName: {
      type: String,
      trim: true,
      default: ""
    },
    designation: {
      type: String,
      trim: true,
      default: ""
    },
    department: {
      type: String,
      trim: true,
      default: ""
    },
    domain: {
      type: String,
      trim: true,
      default: ""
    },
    experience: {
      type: String,
      trim: true,
      default: ""
    },
    profilePhoto: {
      originalName: { type: String, default: "" },
      fileName: { type: String, default: "" },
      path: { type: String, default: "" },
      mimetype: { type: String, default: "" },
      size: { type: Number, default: 0 },
      uploadedAt: { type: Date }
    },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active"
    },
    assignedStudents: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    }],
    assignedBatches: {
      type: [String],
      default: []
    },
    assignedCompanies: {
      type: [String],
      default: []
    },
    assignedDomains: {
      type: [String],
      default: []
    },
    credentialsSentAt: {
      type: Date
    },
    lastNotifiedAt: {
      type: Date
    },
    resume: {
      originalName: { type: String, default: "" },
      fileName: { type: String, default: "" },
      path: { type: String, default: "" },
      mimetype: { type: String, default: "" },
      size: { type: Number, default: 0 },
      uploadedAt: { type: Date }
    }
  },
  { timestamps: true, collection: "mentors" }
);

const Mentor = mongoose.model("Mentor", mentorSchema);

export default Mentor;
