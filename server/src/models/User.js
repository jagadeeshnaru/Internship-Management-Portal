import bcrypt from "bcryptjs";
import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: [2, "Name must be at least 2 characters"]
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Please provide a valid email"]
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: [6, "Password must be at least 6 characters"],
      select: false
    },
    role: {
      type: String,
      enum: ["student", "mentor", "admin", "company-admin"],
      default: "student",
      required: true,
      lowercase: true
    },
    department: {
      type: String,
      trim: true,
      default: ""
    },
    skills: {
      type: [String],
      default: []
    },
    github: {
      type: String,
      trim: true,
      default: ""
    },
    linkedin: {
      type: String,
      trim: true,
      default: ""
    },
    phone: {
      type: String,
      trim: true,
      default: ""
    },
    profileImage: {
      type: String,
      trim: true,
      default: ""
    },
    gender: {
      type: String,
      enum: ["Male", "Female", "Other", ""],
      default: ""
    },
    collegeName: {
      type: String,
      default: ""
    },
    yearOfStudy: {
      type: String,
      default: ""
    },
    internshipMode: {
      type: String,
      enum: ["work-from-home", "work-from-office", "remote", "Remote", ""],
      default: ""
    },
    portfolioUrl: {
      type: String,
      default: ""
    },
    resumeUrl: {
      type: String,
      default: ""
    },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "inactive"],
      default: "approved"
    },
    approvedDate: {
      type: Date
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
  { timestamps: true }
);

userSchema.pre("save", function setApprovedDate(next) {
  if (this.isModified("status") && this.status === "approved") {
    this.approvedDate = new Date();
  } else if (this.isNew && this.status === "approved" && !this.approvedDate) {
    this.approvedDate = new Date();
  }
  next();
});

userSchema.pre("save", async function hashPassword(next) {
  if (!this.isModified("password")) {
    return next();
  }

  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.matchPassword = function matchPassword(enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

userSchema.methods.toSafeObject = function toSafeObject() {
  const user = this.toObject();
  delete user.password;
  return user;
};

const User = mongoose.model("User", userSchema);

export default User;
