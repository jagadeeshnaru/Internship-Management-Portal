import mongoose from "mongoose";

const documentSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    },
    section: {
      type: String,
      enum: [
        "Offer Letter",
        "Resume",
        "Internship Documents",
        "Task Attachments",
        "Certificates",
        "Completion Letter"
      ],
      required: true,
      index: true
    },
    title: {
      type: String,
      required: [true, "Document title is required"],
      trim: true
    },
    description: {
      type: String,
      trim: true,
      default: ""
    },
    file: {
      originalName: { type: String, default: "" },
      fileName: { type: String, default: "" },
      path: { type: String, required: true },
      mimetype: { type: String, default: "" },
      size: { type: Number, default: 0 },
      uploadedAt: { type: Date, default: Date.now }
    },
    verificationId: {
      type: String,
      unique: true,
      index: true
    },
    status: {
      type: String,
      enum: ["Pending", "Verified", "Rejected"],
      default: "Verified"
    },
    source: {
      type: String,
      enum: ["vault", "student-profile", "task", "certificate"],
      default: "vault"
    }
  },
  { timestamps: true, collection: "documents" }
);

documentSchema.pre("save", function assignVerificationId(next) {
  if (!this.verificationId) {
    this.verificationId = `MM-${this.section.replace(/[^A-Z]/gi, "").slice(0, 4).toUpperCase()}-${this._id
      .toString()
      .slice(-8)
      .toUpperCase()}`;
  }

  next();
});

const Document = mongoose.model("Document", documentSchema);

export default Document;
