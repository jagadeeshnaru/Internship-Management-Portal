import mongoose from "mongoose";

const reviewSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true
    },
    studentName: {
      type: String,
      required: [true, "Student name is required"],
      trim: true
    },
    domain: {
      type: String,
      required: [true, "Internship domain is required"],
      trim: true
    },
    mentorName: {
      type: String,
      trim: true,
      default: ""
    },
    rating: {
      type: Number,
      required: [true, "Rating is required"],
      min: [1, "Rating must be at least 1"],
      max: [5, "Rating cannot exceed 5"]
    },
    comment: {
      type: String,
      required: [true, "Comment is required"],
      trim: true
    },
    approved: {
      type: Boolean,
      default: true
    }
  },
  { timestamps: true, collection: "reviews" }
);

const Review = mongoose.model("Review", reviewSchema);

export default Review;
