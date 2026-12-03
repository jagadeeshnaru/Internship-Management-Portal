import Report from "../models/Report.js";
import Mentor from "../models/Mentor.js";
import Notification from "../models/Notification.js";
import Student from "../models/Student.js";
import Internship from "../models/Internship.js";

export const createReport = async (req, res, next) => {
  try {
    const files = req.files?.map((file) => `/uploads/work/${file.filename}`) || [];
    const report = await Report.create({
      studentId: req.user._id,
      reportDate: req.body.reportDate || req.body.date || new Date(),
      workDone: req.body.workDone || req.body.workSummary || req.body.learnings,
      workSummary: req.body.workSummary || req.body.workDone || req.body.learnings,
      learnings: req.body.learnings || req.body.workDone || req.body.workSummary || "",
      challengesFaced: req.body.challengesFaced || req.body.issuesFaced || "",
      issuesFaced: req.body.issuesFaced || req.body.challengesFaced || "",
      remarks: req.body.remarks || "",
      planForTomorrow: req.body.planForTomorrow || "",
      taskSummary: req.body.taskSummary || "",
      hoursWorked: req.body.hoursWorked,
      files,
      status: "pending"
    });
    res.status(201).json({ report });
  } catch (error) {
    next(error);
  }
};

export const getReports = async (req, res, next) => {
  try {
    let query = {};
    if (req.user.role === "student") {
      query.studentId = req.user._id;
    } else if (req.user.role === "mentor") {
      const mentor = await Mentor.findOne({ user: req.user._id });
      const studentIds = mentor ? mentor.assignedStudents : [];
      query.studentId = { $in: studentIds };
    }

    const reports = await Report.find(query).populate("studentId", "name email department").sort({ reportDate: -1, submittedAt: -1 });
    
    // Fetch all internships to map student user ID to internship details
    const studentUserIds = reports.map(r => r.studentId?._id || r.studentId).filter(Boolean);
    const students = await Student.find({ user: { $in: studentUserIds } });
    const studentIds = students.map(s => s._id);
    const internships = await Internship.find({ student: { $in: studentIds } });

    const reportsWithInternships = reports.map(report => {
      const reportObj = report.toObject();
      const studentProfile = students.find(s => String(s.user) === String(report.studentId?._id || report.studentId));
      const internship = studentProfile
        ? internships.find(i => String(i.student) === String(studentProfile._id))
        : null;
      
      reportObj.internship = internship ? {
        company: internship.company,
        domain: internship.domain,
        status: internship.status
      } : null;
      return reportObj;
    });

    res.json({ reports: reportsWithInternships });
  } catch (error) {
    next(error);
  }
};

export const updateReport = async (req, res, next) => {
  try {
    const report = await Report.findOne({ _id: req.params.id, studentId: req.user._id });
    if (!report) {
      res.status(404);
      throw new Error("Report not found");
    }

    if (report.status === "approved") {
      res.status(400);
      throw new Error("Approved reports cannot be edited");
    }

    const files = req.files?.map((file) => `/uploads/work/${file.filename}`) || [];
    report.reportDate = req.body.reportDate || req.body.date || report.reportDate;
    report.taskSummary = req.body.taskSummary ?? report.taskSummary;
    report.hoursWorked = req.body.hoursWorked ?? report.hoursWorked;
    report.learnings = req.body.learnings ?? report.learnings;
    report.challengesFaced = req.body.challengesFaced ?? report.challengesFaced;
    report.planForTomorrow = req.body.planForTomorrow ?? report.planForTomorrow;
    report.workDone = req.body.workDone || req.body.learnings || report.workDone;
    report.workSummary = req.body.workSummary || req.body.learnings || report.workSummary;
    report.issuesFaced = req.body.issuesFaced || req.body.challengesFaced || report.issuesFaced;
    report.remarks = req.body.remarks ?? report.remarks;
    if (files.length) report.files = files;
    report.status = "pending";
    report.submittedAt = new Date();
    await report.save();
    res.json({ report });
  } catch (error) {
    next(error);
  }
};

export const reviewReport = async (req, res, next) => {
  try {
    const { status = "approved", mentorComment = "" } = req.body;
    if (!["approved", "rejected", "changes-requested", "pending"].includes(status)) {
      res.status(400);
      throw new Error("Invalid report review status");
    }

    const report = await Report.findById(req.params.id);
    if (!report) {
      res.status(404);
      throw new Error("Report not found");
    }

    if (req.user.role === "mentor") {
      const mentor = await Mentor.findOne({ user: req.user._id });
      const studentIds = mentor ? mentor.assignedStudents : [];
      const isAssigned = studentIds.map(String).includes(String(report.studentId));
      if (!isAssigned) {
        res.status(403);
        throw new Error("You do not have permission to review this report");
      }
    }

    report.status = status;
    report.mentorComment = mentorComment;
    await report.save();

    await report.populate("studentId", "name email department");
    await Notification.create({
      title: `Daily report ${status.replace("-", " ")}`,
      message: mentorComment?.trim()
        ? `Your daily report was marked ${status.replace("-", " ")}. Feedback: ${mentorComment.trim()}`
        : `Your daily report was marked ${status.replace("-", " ")}.`,
      audience: "student",
      recipient: report.studentId._id || report.studentId,
      sentBy: req.user._id
    });
    res.json({ report });
  } catch (error) {
    next(error);
  }
};
