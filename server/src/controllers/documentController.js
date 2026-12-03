import fs from "fs";
import path from "path";
import Attendance from "../models/Attendance.js";
import Certificate from "../models/Certificate.js";
import Document from "../models/Document.js";
import Internship from "../models/Internship.js";
import Mentor from "../models/Mentor.js";
import Student from "../models/Student.js";
import Task from "../models/Task.js";
import TaskSubmission from "../models/TaskSubmission.js";
import User from "../models/User.js";
import escapeRegex from "../utils/escapeRegex.js";

const uploadsRoot = path.resolve("uploads");

const resolveSafeUploadPath = (rawPath) => {
  const normalized = String(rawPath || "").replace(/^\/+/, "");
  const resolved = path.resolve(normalized);
  if (resolved !== uploadsRoot && !resolved.startsWith(uploadsRoot + path.sep)) {
    return null;
  }
  return resolved;
};

const sections = [
  "Offer Letter",
  "Resume",
  "Internship Documents",
  "Task Attachments",
  "Certificates",
  "Completion Letter"
];

const toPercent = (part, total) => (total > 0 ? Math.round((part / total) * 100) : 0);

const canAccessStudent = async (req, studentId) => {
  if (req.user.role === "student") return String(req.user._id) === String(studentId);
  if (["admin", "company-admin"].includes(req.user.role)) return true;

  const mentor = await Mentor.findOne({ user: req.user._id });
  return Boolean(mentor?.assignedStudents.map(String).includes(String(studentId)));
};

const visibleStudentFilter = async (req, requestedStudentId) => {
  if (req.user.role === "student") return req.user._id;
  if (requestedStudentId) {
    if (!(await canAccessStudent(req, requestedStudentId))) {
      return null;
    }
    return requestedStudentId;
  }
  if (req.user.role === "mentor") {
    const mentor = await Mentor.findOne({ user: req.user._id });
    return { $in: mentor?.assignedStudents || [] };
  }
  return undefined;
};

const fileMeta = (file, fallbackPath = "") => ({
  originalName: file?.originalname || "",
  fileName: file?.filename || "",
  path: file ? `/uploads/work/${file.filename}` : fallbackPath,
  mimetype: file?.mimetype || "",
  size: file?.size || 0,
  uploadedAt: new Date()
});

const toVaultItem = (item) => {
  const object = item.toObject ? item.toObject() : item;
  return {
    _id: object._id,
    studentId: object.studentId,
    section: object.section,
    title: object.title,
    description: object.description || "",
    file: object.file || { path: object.url || "" },
    verificationId: object.verificationId || `MM-${String(object._id).slice(-8).toUpperCase()}`,
    status: object.status || "Verified",
    source: object.source || "vault",
    createdAt: object.createdAt || object.issuedDate || object.submittedAt || object.updatedAt
  };
};

const derivedDocuments = async (studentId) => {
  const [student, certificates, tasks, submissions] = await Promise.all([
    Student.findOne({ user: studentId }).populate("user", "name email"),
    Certificate.find({ studentId }).sort({ issuedDate: -1 }),
    Task.find({ assignedTo: studentId, attachments: { $exists: true, $ne: [] } }).sort({ createdAt: -1 }),
    TaskSubmission.find({ student: studentId, files: { $exists: true, $ne: [] } }).populate("task", "title").sort({ submittedAt: -1 })
  ]);

  const items = [];

  if (student?.resume?.path) {
    items.push({
      _id: `resume-${student._id}`,
      studentId,
      section: "Resume",
      title: student.resume.originalName || "Student Resume",
      file: student.resume,
      verificationId: `MM-RES-${String(student._id).slice(-8).toUpperCase()}`,
      status: "Verified",
      source: "student-profile",
      createdAt: student.resume.uploadedAt || student.updatedAt
    });
  }

  certificates.forEach((certificate) => {
    items.push({
      _id: certificate._id,
      studentId,
      section: "Certificates",
      title: certificate.studentName ? `${certificate.studentName} Certificate` : "Internship Certificate",
      description: certificate.domain || "",
      file: { path: certificate.certificateUrl || "" },
      verificationId: `MM-CERT-${String(certificate._id).slice(-8).toUpperCase()}`,
      status: certificate.status === "issued" ? "Verified" : "Pending",
      source: "certificate",
      createdAt: certificate.issuedDate || certificate.createdAt
    });
  });

  tasks.forEach((task) => {
    task.attachments.forEach((attachment, index) => {
      items.push({
        _id: `${task._id}-attachment-${index}`,
        studentId,
        section: "Task Attachments",
        title: `${task.title} Attachment ${index + 1}`,
        file: { path: attachment },
        verificationId: `MM-TASK-${String(task._id).slice(-8).toUpperCase()}-${index + 1}`,
        status: "Verified",
        source: "task",
        createdAt: task.createdAt
      });
    });
  });

  submissions.forEach((submission) => {
    submission.files.forEach((attachment, index) => {
      items.push({
        _id: `${submission._id}-submission-${index}`,
        studentId,
        section: "Task Attachments",
        title: `${submission.task?.title || "Task"} Submission ${index + 1}`,
        file: { path: attachment },
        verificationId: `MM-SUB-${String(submission._id).slice(-8).toUpperCase()}-${index + 1}`,
        status: submission.status === "Approved" ? "Verified" : "Pending",
        source: "task",
        createdAt: submission.submittedAt
      });
    });
  });

  return items;
};

const certificateEligibility = async (studentId) => {
  const [student, user, attendance, tasks, internship] = await Promise.all([
    Student.findOne({ user: studentId }),
    User.findById(studentId),
    Attendance.find({ studentId }),
    Task.find({ assignedTo: studentId }),
    Student.findOne({ user: studentId }).then((profile) =>
      profile ? Internship.findOne({ student: profile._id }).sort({ startDate: -1 }) : null
    )
  ]);

  const completedAttendance = attendance.filter((record) => record.logoutTime || record.status === "completed").length;
  const attendancePercentage = toPercent(completedAttendance, attendance.length);
  const completedTasks = tasks.filter((task) => task.status === "Approved").length;
  const tasksCompletedPercentage = toPercent(completedTasks, tasks.length);
  const mentorApproved = ["approved", "completed"].includes(String(user?.status || "").toLowerCase()) || tasks.some((task) => task.status === "Approved");
  const internshipCompleted = internship?.status === "completed";

  const conditions = [
    { label: "Attendance >= 75%", value: attendancePercentage, threshold: 75, met: attendancePercentage >= 75 },
    { label: "Tasks Completed >= 90%", value: tasksCompletedPercentage, threshold: 90, met: tasksCompletedPercentage >= 90 },
    { label: "Mentor Approval", value: mentorApproved ? 100 : 0, threshold: 100, met: mentorApproved },
    { label: "Internship Status Completed", value: internshipCompleted ? 100 : 0, threshold: 100, met: internshipCompleted }
  ];

  return {
    status: conditions.every((condition) => condition.met) ? "Unlocked" : "Locked",
    unlockProgressPercentage: Math.round(conditions.filter((condition) => condition.met).length * 25),
    attendancePercentage,
    tasksCompletedPercentage,
    mentorApproval: mentorApproved ? "Approved" : "Pending",
    internshipStatus: internship?.status || "assigned",
    conditions
  };
};

export const getDocumentVault = async (req, res, next) => {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 12, 1), 50);
    const search = String(req.query.search || "").trim().toLowerCase();
    const section = String(req.query.section || "").trim();
    const status = String(req.query.status || "").trim();
    const studentFilter = await visibleStudentFilter(req, req.query.studentId);

    if (studentFilter === null) {
      res.status(403);
      throw new Error("You cannot access this student's vault");
    }

    const baseQuery = {};
    if (studentFilter) baseQuery.studentId = studentFilter;
    if (section) baseQuery.section = section;
    if (status) baseQuery.status = status;
    if (search) {
      const safeRegex = new RegExp(escapeRegex(search), "i");
      baseQuery.$or = [
        { title: safeRegex },
        { description: safeRegex },
        { verificationId: safeRegex }
      ];
    }

    const storedDocuments = await Document.find(baseQuery).populate("studentId", "name email").sort({ createdAt: -1 });
    const studentIds = req.user.role === "student"
      ? [req.user._id]
      : req.query.studentId
        ? [req.query.studentId]
        : [];
    const derived = (await Promise.all(studentIds.map((studentId) => derivedDocuments(studentId)))).flat();

    const allDocuments = [...storedDocuments.map(toVaultItem), ...derived.map(toVaultItem)]
      .filter((document) => !section || document.section === section)
      .filter((document) => !status || document.status === status)
      .filter((document) => !search || [document.title, document.description, document.verificationId]
        .some((value) => String(value || "").toLowerCase().includes(search)))
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    const start = (page - 1) * limit;
    const eligibility = await certificateEligibility(req.query.studentId || req.user._id);
    const certificate = await Certificate.findOne({ studentId: req.query.studentId || req.user._id, status: "issued" }).sort({ issuedDate: -1 });

    if (certificate) {
      eligibility.status = "Unlocked";
      eligibility.unlockProgressPercentage = 100;
      if (eligibility.conditions) {
        eligibility.conditions = eligibility.conditions.map((c) => ({ ...c, met: true, value: 100 }));
      }
    }

    res.json({
      sections,
      documents: allDocuments.slice(start, start + limit),
      pagination: { page, limit, total: allDocuments.length, pages: Math.max(Math.ceil(allDocuments.length / limit), 1) },
      certificate: {
        ...eligibility,
        downloadUrl: eligibility.status === "Unlocked" ? certificate?.certificateUrl || "" : "",
        details: certificate || null
      }
    });
  } catch (error) {
    next(error);
  }
};

export const createDocument = async (req, res, next) => {
  try {
    const studentId = req.user.role === "student" ? req.user._id : req.body.studentId;
    if (!studentId) {
      res.status(400);
      throw new Error("Student ID is required");
    }
    if (!(await canAccessStudent(req, studentId))) {
      res.status(403);
      throw new Error("You cannot upload documents for this student");
    }

    if (!req.file && !req.body.path) {
      res.status(400);
      throw new Error("A document file or path is required");
    }

    if (!req.file && req.body.path && !/^https?:\/\//i.test(req.body.path)) {
      if (!resolveSafeUploadPath(req.body.path)) {
        res.status(400);
        throw new Error("Invalid document path");
      }
    }

    const document = await Document.create({
      studentId,
      uploadedBy: req.user._id,
      section: req.body.section,
      title: req.body.title,
      description: req.body.description || "",
      file: fileMeta(req.file, req.body.path),
      status: req.body.status || "Verified"
    });

    res.status(201).json({ document });
  } catch (error) {
    next(error);
  }
};

export const updateDocument = async (req, res, next) => {
  try {
    const document = await Document.findById(req.params.id);
    if (!document) {
      res.status(404);
      throw new Error("Document not found");
    }
    if (!(await canAccessStudent(req, document.studentId))) {
      res.status(403);
      throw new Error("You cannot update this document");
    }

    ["section", "title", "description", "status"].forEach((field) => {
      if (req.body[field] !== undefined) document[field] = req.body[field];
    });
    if (req.file) document.file = fileMeta(req.file);
    await document.save();

    res.json({ document });
  } catch (error) {
    next(error);
  }
};

export const deleteDocument = async (req, res, next) => {
  try {
    const document = await Document.findById(req.params.id);
    if (!document) {
      res.status(404);
      throw new Error("Document not found");
    }
    if (!(await canAccessStudent(req, document.studentId))) {
      res.status(403);
      throw new Error("You cannot delete this document");
    }

    await document.deleteOne();
    res.json({ message: "Document deleted successfully" });
  } catch (error) {
    next(error);
  }
};

export const downloadDocument = async (req, res, next) => {
  try {
    const document = await Document.findById(req.params.id);
    if (!document) {
      res.status(404);
      throw new Error("Document not found");
    }
    if (!(await canAccessStudent(req, document.studentId))) {
      res.status(403);
      throw new Error("You cannot download this document");
    }

    if (/^https?:\/\//i.test(document.file.path)) {
      return res.redirect(document.file.path);
    }

    const filePath = resolveSafeUploadPath(document.file.path);
    if (!filePath || !fs.existsSync(filePath)) {
      res.status(404);
      throw new Error("Document file not found");
    }
    res.download(filePath, document.file.originalName || document.title);
  } catch (error) {
    next(error);
  }
};
