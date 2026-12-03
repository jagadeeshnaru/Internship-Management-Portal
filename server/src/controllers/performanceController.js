import Performance from "../models/Performance.js";
import Mentor from "../models/Mentor.js";
import Notification from "../models/Notification.js";

const gradeFromScore = (score) => {
  if (score >= 90) return "A+";
  if (score >= 80) return "A";
  if (score >= 70) return "B+";
  if (score >= 60) return "B";
  return "C";
};

const normalizeScores = (scores = {}) => {
  const fields = [
    "technicalSkills",
    "communicationSkills",
    "taskCompletion",
    "problemSolving",
    "teamCollaboration",
    "professionalism"
  ];

  return fields.reduce((acc, field) => {
    const value = Number(scores[field]);
    acc[field] = Math.min(Math.max(Number.isFinite(value) ? value : 1, 1), 10);
    return acc;
  }, {});
};

const performancePayload = (req) => {
  const scores = normalizeScores(req.body.scores || req.body);
  const rawTotal = Object.values(scores).reduce((sum, score) => sum + score, 0);
  const totalScore = Math.round((rawTotal / 60) * 100);

  return {
    studentId: req.body.studentId,
    mentorId: req.user._id,
    mentorFeedback: req.body.mentorFeedback || req.body.remarks || "",
    rating: Math.round(rawTotal / 6),
    scores,
    remarks: req.body.remarks || "",
    suggestions: req.body.suggestions || "",
    improvementAreas: req.body.improvementAreas || "",
    totalScore,
    grade: gradeFromScore(totalScore),
    progressPercentage: totalScore,
    analytics: {
      taskCompletion: scores.taskCompletion * 10,
      attendanceScore: Number(req.body.attendanceScore) || totalScore,
      reportQuality: Number(req.body.reportQuality) || totalScore
    },
    reviewDate: req.body.reviewDate || new Date()
  };
};

const assertCanReviewStudent = async (req, studentId) => {
  if (req.user.role !== "mentor") return;

  const mentor = await Mentor.findOne({ user: req.user._id });
  const studentIds = mentor ? mentor.assignedStudents : [];
  const isAssigned = studentIds.map(String).includes(String(studentId));
  if (!isAssigned) {
    const error = new Error("You do not have permission to review this student");
    error.statusCode = 403;
    throw error;
  }
};

export const createPerformanceReview = async (req, res, next) => {
  try {
    await assertCanReviewStudent(req, req.body.studentId);

    const performance = await Performance.create(performancePayload(req));
    await performance.populate(["studentId", "mentorId"]);

    await Notification.create({
      title: "New Performance Review",
      message: `Your performance review was created by ${req.user.name}. Overall score: ${performance.totalScore}%, Grade: ${performance.grade}.`,
      type: "Performance Feedback",
      audience: "student",
      recipient: performance.studentId,
      sentBy: req.user._id,
      sentAt: new Date(),
      deliveryStatus: "Sent"
    });

    res.status(201).json({ performance });
  } catch (error) {
    if (error.statusCode) res.status(error.statusCode);
    next(error);
  }
};

export const updatePerformanceReview = async (req, res, next) => {
  try {
    const existing = await Performance.findById(req.params.id);
    if (!existing) {
      res.status(404);
      throw new Error("Performance review not found");
    }

    const studentId = req.body.studentId || existing.studentId;
    await assertCanReviewStudent(req, studentId);

    const performance = await Performance.findByIdAndUpdate(
      req.params.id,
      performancePayload({ ...req, body: { ...req.body, studentId } }),
      { new: true, runValidators: true }
    ).populate(["studentId", "mentorId"]);

    await Notification.create({
      title: "Performance Review Updated",
      message: `Your performance review was updated by ${req.user.name}. Overall score: ${performance.totalScore}%, Grade: ${performance.grade}.`,
      type: "Performance Feedback",
      audience: "student",
      recipient: performance.studentId,
      sentBy: req.user._id,
      sentAt: new Date(),
      deliveryStatus: "Sent"
    });

    res.json({ performance });
  } catch (error) {
    if (error.statusCode) res.status(error.statusCode);
    next(error);
  }
};

export const getPerformanceReviews = async (req, res, next) => {
  try {
    let query = {};
    if (req.user.role === "student") {
      query.studentId = req.user._id;
    } else if (req.user.role === "mentor") {
      const mentor = await Mentor.findOne({ user: req.user._id });
      const studentIds = mentor ? mentor.assignedStudents : [];
      query.studentId = { $in: studentIds };
    }

    const performance = await Performance.find(query)
      .populate("studentId", "name email department")
      .populate("mentorId", "name email")
      .sort({ reviewDate: -1 });
    res.json({ performance });
  } catch (error) {
    next(error);
  }
};
