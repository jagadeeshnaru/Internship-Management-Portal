import mongoose from "mongoose";

const inquirySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      trim: true
    },
    phone: {
      type: String,
      required: [true, "Phone number is required"],
      trim: true
    },
    reason: {
      type: String,
      required: [true, "Reason is required"],
      trim: true
    },
    status: {
      type: String,
      enum: ["pending", "completed", "rejected"],
      default: "pending"
    }
  },
  { timestamps: true, collection: "inquiries" }
);

const Inquiry = mongoose.model("Inquiry", inquirySchema);

export default Inquiry;
