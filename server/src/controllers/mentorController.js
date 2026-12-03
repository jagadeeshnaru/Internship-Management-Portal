import crypto from "crypto";
import ActivityLog from "../models/ActivityLog.js";
import Mentor from "../models/Mentor.js";
import Notification from "../models/Notification.js";
import Student from "../models/Student.js";
import User from "../models/User.js";
import Internship from "../models/Internship.js";
import Meeting from "../models/Meeting.js";
import Task from "../models/Task.js";
import Attendance from "../models/Attendance.js";
import Performance from "../models/Performance.js";
import escapeRegex from "../utils/escapeRegex.js";

const splitList = (value) => {
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean);
  if (!value) return [];
  return String(value).split(",").map((item) => item.trim()).filter(Boolean);
};

const userStatusFromMentorStatus = (status) => (status === "inactive" ? "inactive" : "approved");

const createActivity = (req, action, entityId, message, metadata = {}) =>
  ActivityLog.create({
    action,
    entity: "mentor",
    entityId,
    message,
    metadata,
    performedBy: req.user?._id
  });

const generateMentorId = async () => {
  const year = new Date().getFullYear();
  const count = await Mentor.countDocuments({
    createdAt: {
      $gte: new Date(`${year}-01-01T00:00:00.000Z`),
      $lte: new Date(`${year}-12-31T23:59:59.999Z`)
    }
  });
  return `MNT-${year}-${String(count + 1).padStart(4, "0")}`;
};

const generatePassword = () => crypto.randomBytes(9).toString("base64url");

const mentorPayload = (req) => {
  const payload = {
    fullName: req.body.fullName,
    email: req.body.email?.toLowerCase(),
    mobileNumber: req.body.mobileNumber,
    companyName: req.body.companyName,
    designation: req.body.designation,
    department: req.body.department,
    domain: req.body.domain,
    experience: req.body.experience,
    status: req.body.status || "active"
  };

  if (req.file) {
    payload.profilePhoto = {
      originalName: req.file.originalname,
      fileName: req.file.filename,
      path: `/uploads/mentors/${req.file.filename}`,
      mimetype: req.file.mimetype,
      size: req.file.size,
      uploadedAt: new Date()
    };
  }

  return payload;
};

const populateMentor = (query) =>
  query
    .populate("user", "name email phone role status department profileImage github linkedin")
    .populate("assignedStudents", "name email phone department status");

const toPercent = (part, total) => (total > 0 ? Math.round((part / total) * 100) : 0);

const monthLabel = (date) => date.toLocaleString("en-US", { month: "short" });

export const getMentorDashboard = async (req, res, next) => {
  try {
    const mentor = await Mentor.findOne({ user: req.user._id }).populate(
      "assignedStudents",
      "name email phone department status"
    );

    if (!mentor) {
      res.status(404);
      throw new Error("Mentor profile not found");
    }

    const directStudentUserIds = mentor.assignedStudents.map((student) => student._id);
    const studentProfiles = await Student.find({
      $or: [
        { user: { $in: directStudentUserIds } },
        { assignedMentor: String(mentor._id) }
      ]
    }).populate("user", "name email phone role department status");

    const internships = await Internship.find({ mentor: req.user._id })
      .populate({
        path: "student",
        populate: { path: "user", select: "name email phone role department status" }
      })
      .sort({ startDate: 1 });

    const studentByUserId = new Map();
    studentProfiles.forEach((student) => {
      if (student.user?._id) studentByUserId.set(String(student.user._id), student);
    });
    internships.forEach((internship) => {
      if (internship.student?.user?._id) studentByUserId.set(String(internship.student.user._id), internship.student);
    });

    mentor.assignedStudents.forEach((studentUser) => {
      if (!studentByUserId.has(String(studentUser._id))) {
        studentByUserId.set(String(studentUser._id), {
          user: studentUser,
          name: studentUser.name,
          email: studentUser.email,
          department: studentUser.department
        });
      }
    });

    const assignedStudentUserIds = [...studentByUserId.keys()];
    const tasks = assignedStudentUserIds.length
      ? await Task.find({ assignedTo: { $in: assignedStudentUserIds } })
          .populate("assignedTo", "name email role department")
          .populate("assignedBy", "name email role")
          .populate({
            path: "latestSubmission",
            populate: { path: "student", select: "name email role" }
          })
          .sort({ updatedAt: -1 })
      : [];

    const now = new Date();
    const [attendances, performances] = assignedStudentUserIds.length
      ? await Promise.all([
          Attendance.find({ studentId: { $in: assignedStudentUserIds } }),
          Performance.find({ studentId: { $in: assignedStudentUserIds } }).sort({ reviewDate: -1 })
        ])
      : [[], []];

    const upcomingMeetings = assignedStudentUserIds.length
      ? await Meeting.find({
          mentorId: req.user._id,
          studentId: { $in: assignedStudentUserIds },
          scheduledAt: { $gte: now }
        })
          .populate("studentId", "name email")
          .populate("mentorId", "name email")
          .sort({ scheduledAt: 1 })
          .limit(5)
      : [];

    const completedTasks = tasks.filter((task) => task.status === "Approved").length;
    const pendingReviews = tasks.filter((task) => task.status === "Submitted");
    const activeInternships = internships.filter((internship) => internship.status === "active").length;
    const completedInternships = internships.filter((internship) => internship.status === "completed").length;

    const students = [...studentByUserId.values()].map((student, index) => {
      const userId = String(student.user?._id || student.user || assignedStudentUserIds[index]);
      const studentTasks = tasks.filter((task) => String(task.assignedTo?._id || task.assignedTo) === userId);
      const studentCompletedTasks = studentTasks.filter((task) => task.status === "Approved").length;
      const internship = internships.find((item) => String(item.student?.user?._id) === userId);

      const studentAttendance = attendances.filter((record) => String(record.studentId) === userId);
      const studentCompletedAttendance = studentAttendance.filter((record) => record.logoutTime || record.status === "completed").length;
      const attendancePercentage = toPercent(studentCompletedAttendance, studentAttendance.length);

      const latestPerformance = performances.find((perf) => String(perf.studentId) === userId);
      const performanceScore = latestPerformance?.totalScore || latestPerformance?.progressPercentage || 0;

      return {
        id: userId,
        name: student.name || student.user?.name || `Mentee ${index + 1}`,
        email: student.email || student.user?.email || "",
        department: student.department || student.user?.department || "",
        progress: toPercent(studentCompletedTasks, studentTasks.length),
        taskCompletionPercentage: toPercent(studentCompletedTasks, studentTasks.length),
        internshipStatus: internship?.status || "assigned",
        internshipId: internship?._id || null,
        internshipCompany: internship?.company || "",
        internshipDomain: internship?.domain || student.department || student.user?.department || "",
        internshipDuration: internship?.duration || "",
        internshipStartDate: internship?.startDate || null,
        internshipEndDate: internship?.endDate || null,
        completionDate: internship?.completedAt || null,
        mentorRemarks: internship?.mentorRemarks || "",
        evaluation: internship?.evaluationGrade || "",
        tasksAssigned: studentTasks.length,
        completedTasks: studentCompletedTasks,
        attendancePercentage,
        performanceScore,
        performanceRating: latestPerformance?.rating || null,
        performanceGrade: latestPerformance?.grade || ""
      };
    });

    const trend = Array.from({ length: 6 }, (_, index) => {
      const date = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1);
      const monthEnd = new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999);
      const visibleTasks = tasks.filter((task) => new Date(task.createdAt) <= monthEnd);
      const visibleCompletedTasks = visibleTasks.filter(
        (task) => task.status === "Approved" && new Date(task.updatedAt || task.createdAt) <= monthEnd
      );

      return {
        label: monthLabel(date),
        value: toPercent(visibleCompletedTasks.length, visibleTasks.length)
      };
    });

    res.json({
      stats: {
        assignedInterns: assignedStudentUserIds.length,
        activeInternships,
        pendingReviews: pendingReviews.length,
        avgProgress: students.length
          ? Math.round(students.reduce((sum, student) => sum + student.progress, 0) / students.length)
          : 0,
        tasksAssigned: tasks.length,
        completionRate: toPercent(completedInternships, internships.length)
      },
      students,
      progressTrend: trend,
      pendingReviews: pendingReviews.slice(0, 5).map((task) => ({
        id: task._id,
        studentName: task.assignedTo?.name || "Student",
        taskTitle: task.title,
        submittedAt: task.latestSubmission?.submittedAt || task.updatedAt || task.createdAt,
        priority: task.priority || "Medium"
      })),
      upcomingMeetings: upcomingMeetings.map((meeting) => ({
        id: meeting._id,
        studentName: meeting.studentId?.name || "Student",
        type: meeting.type || "meeting",
        date: meeting.scheduledAt,
        link: meeting.meetingLink
      }))
    });
  } catch (error) {
    next(error);
  }
};

export const getMentorStats = async (_req, res, next) => {
  try {
    const [total, active, inactive, assigned] = await Promise.all([
      Mentor.countDocuments(),
      Mentor.countDocuments({ status: "active" }),
      Mentor.countDocuments({ status: "inactive" }),
      Mentor.countDocuments({ "assignedStudents.0": { $exists: true } })
    ]);

    res.json({
      stats: {
        total,
        active,
        inactive,
        assigned,
        unassigned: Math.max(total - assigned, 0)
      }
    });
  } catch (error) {
    next(error);
  }
};

export const getMentors = async (req, res, next) => {
  try {
    const { search = "", status = "", domain = "", sort = "createdAt", order = "desc", page = 1, limit = 10 } = req.query;
    const query = {};

    if (status) query.status = status;
    if (domain) query.domain = domain;
    if (search) {
      const regex = new RegExp(escapeRegex(search), "i");
      query.$or = [
        { fullName: regex },
        { email: regex },
        { companyName: regex },
        { domain: regex }
      ];
    }

    const sortFieldMap = {
      name: "fullName",
      dateAdded: "createdAt",
      company: "companyName",
      createdAt: "createdAt"
    };
    const sortField = sortFieldMap[sort] || "createdAt";
    const sortDirection = order === "asc" ? 1 : -1;
    const pageNumber = Math.max(Number(page) || 1, 1);
    const pageSize = Math.min(Math.max(Number(limit) || 10, 1), 100);

    const [mentors, total] = await Promise.all([
      populateMentor(Mentor.find(query))
        .sort({ [sortField]: sortDirection })
        .skip((pageNumber - 1) * pageSize)
        .limit(pageSize),
      Mentor.countDocuments(query)
    ]);

    res.json({
      mentors,
      pagination: {
        page: pageNumber,
        limit: pageSize,
        total,
        pages: Math.max(Math.ceil(total / pageSize), 1)
      }
    });
  } catch (error) {
    next(error);
  }
};

export const createMentor = async (req, res, next) => {
  try {
    const payload = mentorPayload(req);
    if (!payload.fullName || !payload.email || !req.body.github?.trim() || !req.body.linkedin?.trim()) {
      res.status(400);
      throw new Error("Full name, email, GitHub and LinkedIn profile URLs are required");
    }

    const existingUser = await User.findOne({ email: payload.email });
    if (existingUser) {
      res.status(409);
      throw new Error("Email is already registered");
    }

    const password = req.body.password || generatePassword();
    const mentorId = await generateMentorId();
    const user = await User.create({
      name: payload.fullName,
      email: payload.email,
      password,
      role: "mentor",
      phone: payload.mobileNumber,
      department: payload.domain || payload.department,
      profileImage: payload.profilePhoto?.path || "",
      status: userStatusFromMentorStatus(payload.status),
      github: req.body.github || "",
      linkedin: req.body.linkedin || ""
    });

    const mentor = await Mentor.create({
      ...payload,
      user: user._id,
      mentorId,
      credentialsSentAt: new Date()
    });

    await Notification.create({
      title: "Mentor account created",
      message: `Login credentials generated for ${payload.fullName}.`,
      audience: "mentor",
      recipient: user._id,
      sentBy: req.user._id
    });
    await createActivity(req, "created", mentor._id, `Mentor ${payload.fullName} was created`, { mentorId });

    res.status(201).json({
      mentor: await populateMentor(Mentor.findById(mentor._id)),
      credentials: {
        email: payload.email,
        password
      }
    });
  } catch (error) {
    next(error);
  }
};

export const getMentorById = async (req, res, next) => {
  try {
    const mentor = await populateMentor(Mentor.findById(req.params.id));
    if (!mentor) {
      res.status(404);
      throw new Error("Mentor not found");
    }

    const activity = await ActivityLog.find({ entity: "mentor", entityId: mentor._id })
      .populate("performedBy", "name role")
      .sort({ createdAt: -1 })
      .limit(20);

    res.json({ mentor, activity });
  } catch (error) {
    next(error);
  }
};

export const updateMentor = async (req, res, next) => {
  try {
    if (!req.body.github?.trim() || !req.body.linkedin?.trim()) {
      res.status(400);
      throw new Error("GitHub and LinkedIn profile URLs are mandatory");
    }

    const payload = mentorPayload(req);
    const mentor = await Mentor.findByIdAndUpdate(req.params.id, payload, { new: true, runValidators: true });
    if (!mentor) {
      res.status(404);
      throw new Error("Mentor not found");
    }

    const user = await User.findById(mentor.user);
    if (user) {
      user.name = mentor.fullName;
      user.email = mentor.email;
      user.phone = mentor.mobileNumber;
      user.department = mentor.domain || mentor.department;
      user.profileImage = mentor.profilePhoto?.path || "";
      user.status = userStatusFromMentorStatus(mentor.status);
      user.github = req.body.github || "";
      user.linkedin = req.body.linkedin || "";
      if (req.body.password) {
        user.password = req.body.password;
      }
      await user.save();
    }

    await createActivity(req, "updated", mentor._id, `Mentor ${mentor.fullName} was updated`);
    res.json({ mentor: await populateMentor(Mentor.findById(mentor._id)) });
  } catch (error) {
    next(error);
  }
};

export const deleteMentor = async (req, res, next) => {
  try {
    const mentor = await Mentor.findById(req.params.id);
    if (!mentor) {
      res.status(404);
      throw new Error("Mentor not found");
    }

    await Student.updateMany({ assignedMentor: String(mentor._id) }, { $set: { assignedMentor: "" } });
    await User.findByIdAndDelete(mentor.user);
    await Mentor.findByIdAndDelete(mentor._id);
    await createActivity(req, "deleted", mentor._id, `Mentor ${mentor.fullName} was deleted`);

    res.json({ message: "Mentor removed successfully" });
  } catch (error) {
    next(error);
  }
};

export const assignMentor = async (req, res, next) => {
  try {
    const mentor = await Mentor.findById(req.params.id);
    if (!mentor) {
      res.status(404);
      throw new Error("Mentor not found");
    }

    const assignedStudents = splitList(req.body.assignedStudents);
    mentor.assignedStudents = assignedStudents;
    mentor.assignedBatches = splitList(req.body.assignedBatches);
    mentor.assignedCompanies = splitList(req.body.assignedCompanies);
    mentor.assignedDomains = splitList(req.body.assignedDomains);
    mentor.lastNotifiedAt = new Date();
    await mentor.save();

    await Student.updateMany({ assignedMentor: String(mentor._id) }, { $set: { assignedMentor: "" } });
    await Student.updateMany({ user: { $in: assignedStudents } }, { $set: { assignedMentor: String(mentor._id) } });

    // Sync with Internship collection
    // 1. Remove this mentor from all internship documents
    await Internship.updateMany({ mentor: mentor.user }, { $set: { mentor: null } });
    // 2. Find the Student profile IDs for the assigned students
    const studentProfiles = await Student.find({ user: { $in: assignedStudents } });
    const studentProfileIds = studentProfiles.map(p => p._id);
    // 3. Assign this mentor's User ID to their internship documents
    await Internship.updateMany({ student: { $in: studentProfileIds } }, { $set: { mentor: mentor.user } });

    await Notification.create({
      title: "Internship assignment updated",
      message: `You have ${assignedStudents.length} assigned student(s) and updated internship responsibilities.`,
      audience: "mentor",
      recipient: mentor.user,
      sentBy: req.user._id
    });
    await createActivity(req, "assigned", mentor._id, `Assignments updated for ${mentor.fullName}`, {
      assignedStudents,
      assignedBatches: mentor.assignedBatches,
      assignedCompanies: mentor.assignedCompanies,
      assignedDomains: mentor.assignedDomains
    });

    res.json({ mentor: await populateMentor(Mentor.findById(mentor._id)) });
  } catch (error) {
    next(error);
  }
};

export const notifyMentor = async (req, res, next) => {
  try {
    const mentor = await Mentor.findById(req.params.id);
    if (!mentor) {
      res.status(404);
      throw new Error("Mentor not found");
    }

    const notification = await Notification.create({
      title: req.body.title || "Internship update",
      message: req.body.message || "Please check the latest internship updates in your portal.",
      audience: "mentor",
      recipient: mentor.user,
      sentBy: req.user._id
    });
    mentor.lastNotifiedAt = new Date();
    await mentor.save();
    await createActivity(req, "notified", mentor._id, `Notification sent to ${mentor.fullName}`, {
      notification: notification._id
    });

    res.status(201).json({ notification });
  } catch (error) {
    next(error);
  }
};

export const uploadMentorResume = async (req, res, next) => {
  try {
    if (req.user.role === "mentor") {
      res.status(403);
      throw new Error("Only administrators can update mentor resume");
    }

    if (!req.file) {
      res.status(400);
      throw new Error("Resume file is required");
    }

    const resume = {
      originalName: req.file.originalname,
      fileName: req.file.filename,
      path: `/uploads/resumes/${req.file.filename}`,
      mimetype: req.file.mimetype,
      size: req.file.size,
      uploadedAt: new Date()
    };

    const mentor = await Mentor.findOneAndUpdate(
      { user: req.user._id },
      { $set: { resume } },
      { new: true, runValidators: true }
    );

    // Also sync resumeUrl on the User model
    await User.findByIdAndUpdate(req.user._id, { resumeUrl: resume.path });

    res.status(201).json({ mentor, resume });
  } catch (error) {
    next(error);
  }
};
