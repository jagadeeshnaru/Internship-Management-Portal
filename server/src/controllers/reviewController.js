import Review from "../models/Review.js";
import Student from "../models/Student.js";
import Internship from "../models/Internship.js";

export const createReview = async (req, res, next) => {
  try {
    const { rating, comment } = req.body;

    if (!rating || !comment) {
      res.status(400);
      throw new Error("Rating and comment description are required.");
    }

    if (comment.trim().length < 15) {
      res.status(400);
      throw new Error("Review description must be at least 15 characters long.");
    }

    const student = await Student.findOne({ user: req.user._id });
    if (!student) {
      res.status(404);
      throw new Error("Student profile not found.");
    }

    // Try to find active internship to fetch mentor details
    const internship = await Internship.findOne({ student: student._id }).populate("mentor", "name");
    const mentorName = internship?.mentor?.name || student.assignedMentor || "";

    const review = await Review.findOneAndUpdate(
      { student: student._id },
      {
        student: student._id,
        studentName: student.name,
        domain: student.internshipDomain || student.department || "Intern",
        mentorName,
        rating: Number(rating),
        comment: comment.trim(),
        approved: Number(rating) >= 4
      },
      { new: true, upsert: true, runValidators: true }
    );

    res.status(201).json({ review });
  } catch (error) {
    next(error);
  }
};

export const getApprovedReviews = async (req, res, next) => {
  try {
    const reviews = await Review.find({ approved: true, rating: { $gte: 4 } })
      .sort({ createdAt: -1 });

    res.json({ reviews });
  } catch (error) {
    next(error);
  }
};
