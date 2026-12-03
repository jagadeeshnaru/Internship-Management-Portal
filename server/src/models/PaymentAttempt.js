import mongoose from "mongoose";

const paymentAttemptSchema = new mongoose.Schema(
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
    orderId: {
      type: String,
      default: ""
    },
    razorpayPaymentId: {
      type: String,
      default: ""
    },
    paymentMethod: {
      type: String,
      default: ""
    },
    amount: {
      type: Number,
      default: 0
    },
    status: {
      type: String,
      enum: ["initiated", "success", "failed", "cancelled"],
      default: "initiated"
    },
    errorReason: {
      type: String,
      default: ""
    },
    attemptedAt: {
      type: Date,
      default: Date.now
    }
  },
  { timestamps: true, collection: "payment_attempts" }
);

const PaymentAttempt = mongoose.model("PaymentAttempt", paymentAttemptSchema);

export default PaymentAttempt;
