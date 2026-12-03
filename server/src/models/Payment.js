import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true
    },
    razorpayOrderId: {
      type: String,
      required: true
    },
    razorpayPaymentId: {
      type: String,
      required: true,
      unique: true
    },
    razorpaySignature: {
      type: String,
      required: true
    },
    paymentMethod: {
      type: String,
      required: true
    },
    amount: {
      type: Number,
      required: true
    },
    status: {
      type: String,
      enum: ["success", "failed"],
      default: "success"
    },
    paymentDate: {
      type: Date,
      default: Date.now
    }
  },
  { timestamps: true, collection: "payments" }
);

const Payment = mongoose.model("Payment", paymentSchema);

export default Payment;
