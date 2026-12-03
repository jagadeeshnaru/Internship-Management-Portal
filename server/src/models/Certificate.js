import mongoose from "mongoose";

const certificateSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    studentName: { type: String, trim: true },
    domain: { type: String, trim: true },
    duration: { type: String, trim: true },
    grade: { type: String, trim: true },
    signature: { type: String, trim: true },
    signatureImage: { type: String, trim: true },
    certificateUrl: { type: String, trim: true, default: "" },
    status: {
      type: String,
      enum: ["pending", "approved", "issued"],
      default: "issued"
    },
    issuedDate: { type: Date, default: Date.now },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" }
  },
  { timestamps: true, collection: "certificates" }
);

const Certificate = mongoose.model("Certificate", certificateSchema);

export default Certificate;
