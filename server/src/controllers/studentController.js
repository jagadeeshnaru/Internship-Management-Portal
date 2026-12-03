import Student from "../models/Student.js";
import Attendance from "../models/Attendance.js";
import Certificate from "../models/Certificate.js";
import Internship from "../models/Internship.js";
import Review from "../models/Review.js";
import Mentor from "../models/Mentor.js";
import Meeting from "../models/Meeting.js";
import Notification from "../models/Notification.js";
import Performance from "../models/Performance.js";
import Report from "../models/Report.js";
import Task from "../models/Task.js";
import User from "../models/User.js";
import { generateInternId } from "../utils/generateInternId.js";

const splitList = (value) => {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }

  if (!value) {
    return [];
  }

  return String(value)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
};

const studentPayload = async (req, existingStudent) => {
  const isStudentRole = req.user.role === "student";

  const technicalSkills = req.body.technicalSkills !== undefined ? splitList(req.body.technicalSkills) : (existingStudent?.technicalSkills || []);
  const softSkills = req.body.softSkills !== undefined ? splitList(req.body.softSkills) : (existingStudent?.softSkills || []);
  const customSkills = req.body.customSkills !== undefined ? splitList(req.body.customSkills) : (existingStudent?.customSkills || []);
  
  const resolvedSkills = [
    ...technicalSkills,
    ...softSkills,
    ...customSkills
  ];
  
  const skills = resolvedSkills.length > 0 
    ? resolvedSkills 
    : (req.body.skills !== undefined ? splitList(req.body.skills) : (existingStudent?.skills || []));

  return {
    user: req.user._id,
    name: isStudentRole ? (existingStudent?.name || req.user.name) : (req.body.name || req.user.name),
    email: isStudentRole ? (existingStudent?.email || req.user.email) : (req.body.email || req.user.email),
    phone: isStudentRole ? (existingStudent?.phone ?? req.user.phone) : (req.body.phone ?? req.user.phone),
    rollNumber: req.body.rollNumber ?? existingStudent?.rollNumber ?? "",
    internId: existingStudent?.internId || await generateInternId("student"),
    department: isStudentRole ? (existingStudent?.department) : req.body.department,
    college: isStudentRole ? (existingStudent?.college) : req.body.college,
    branch: isStudentRole ? (existingStudent?.branch) : req.body.branch,
    skills,
    internshipPreferences: req.body.internshipPreferences !== undefined ? splitList(req.body.internshipPreferences) : (existingStudent?.internshipPreferences || []),
    internshipDomain: isStudentRole ? (existingStudent?.internshipDomain) : req.body.internshipDomain,
    assignedMentor: isStudentRole ? (existingStudent?.assignedMentor) : req.body.assignedMentor,
    joiningDate: isStudentRole ? (existingStudent?.joiningDate) : (req.body.joiningDate || undefined),
    
    // New fields:
    technicalSkills,
    softSkills,
    customSkills,
    cgpa: req.body.cgpa !== undefined ? req.body.cgpa : (existingStudent?.cgpa || null),
    projectsCompleted: req.body.projectsCompleted !== undefined ? req.body.projectsCompleted : (existingStudent?.projectsCompleted || []),
    emergencyContact: req.body.emergencyContact !== undefined ? req.body.emergencyContact : (existingStudent?.emergencyContact || null),
    interestedDomains: req.body.interestedDomains !== undefined ? splitList(req.body.interestedDomains) : (existingStudent?.interestedDomains || [])
  };
};

const syncStudentUser = async (req, student) => {
  const updates = {};
  const isStudentRole = req.user.role === "student";

  if (!isStudentRole) {
    ["name", "phone", "department"].forEach((field) => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });
    if (req.body.college !== undefined) updates.collegeName = req.body.college;
    if (req.body.year !== undefined || req.body.yearOfStudy !== undefined) {
      updates.yearOfStudy = req.body.year || req.body.yearOfStudy;
    }
  }

  if (req.body.portfolioUrl !== undefined) updates.portfolioUrl = req.body.portfolioUrl;
  if (req.body.github !== undefined) updates.github = req.body.github;
  if (req.body.linkedin !== undefined) updates.linkedin = req.body.linkedin;
  if (req.body.skills !== undefined) updates.skills = splitList(req.body.skills);

  // Sync new fields
  if (student.technicalSkills !== undefined) updates.technicalSkills = student.technicalSkills;
  if (student.softSkills !== undefined) updates.softSkills = student.softSkills;
  if (student.customSkills !== undefined) updates.customSkills = student.customSkills;
  if (student.cgpa !== undefined) updates.cgpa = student.cgpa;
  if (student.projectsCompleted !== undefined) updates.projectsCompleted = student.projectsCompleted;
  if (student.emergencyContact !== undefined) updates.emergencyContact = student.emergencyContact;
  if (student.interestedDomains !== undefined) updates.interestedDomains = student.interestedDomains;

  if (Object.keys(updates).length) {
    await User.findByIdAndUpdate(req.user._id, updates, { runValidators: true });
  }

  return student;
};

const toPercent = (part, total) => (total > 0 ? Math.round((part / total) * 100) : 0);

const getMonthLabel = (date) => new Date(date).toLocaleString("en-US", { month: "short" });

const getTrendBuckets = (records, dateSelector, valueSelector) => {
  const now = new Date();
  return Array.from({ length: 6 }, (_, index) => {
    const bucketDate = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1);
    const month = bucketDate.getMonth();
    const year = bucketDate.getFullYear();
    const bucketRecords = records.filter((record) => {
      const date = new Date(dateSelector(record));
      return date.getMonth() === month && date.getFullYear() === year;
    });
    const value = bucketRecords.length
      ? Math.round(bucketRecords.reduce((sum, record) => sum + valueSelector(record), 0) / bucketRecords.length)
      : 0;

    return { label: getMonthLabel(bucketDate), value };
  });
};

const getAssignedStudentUserIds = async (mentorUserId) => {
  const mentor = await Mentor.findOne({ user: mentorUserId });
  if (!mentor) return { mentor: null, studentUserIds: [] };

  const directIds = mentor.assignedStudents.map(String);
  const profileIds = await Student.find({ assignedMentor: String(mentor._id) }).distinct("user");
  const internshipStudentProfiles = await Internship.find({ mentor: mentorUserId }).distinct("student");
  const internshipUserIds = internshipStudentProfiles.length
    ? await Student.find({ _id: { $in: internshipStudentProfiles } }).distinct("user")
    : [];

  return {
    mentor,
    studentUserIds: [...new Set([...directIds, ...profileIds.map(String), ...internshipUserIds.map(String)])]
  };
};

const buildMentorStudentSummary = async (studentUserId, mentor) => {
  const profile = await Student.findOne({ user: studentUserId }).populate("user", "name email phone department status collegeName yearOfStudy resumeUrl technicalSkills softSkills customSkills cgpa projectsCompleted emergencyContact interestedDomains");
  const userRecord = profile?.user || await User.findById(studentUserId).select("name email phone department status collegeName yearOfStudy resumeUrl technicalSkills softSkills customSkills cgpa projectsCompleted emergencyContact interestedDomains");
  const internship = profile
    ? await Internship.findOne({ student: profile._id, mentor: mentor.user }).sort({ startDate: -1 })
    : null;
  const [tasks, attendance, reports, certificate] = await Promise.all([
    Task.find({ assignedTo: studentUserId }).sort({ deadline: 1 }),
    Attendance.find({ studentId: studentUserId }).sort({ date: -1 }),
    Report.find({ studentId: studentUserId }).sort({ submittedAt: -1 }),
    Certificate.findOne({ studentId: studentUserId }).sort({ issuedDate: -1 })
  ]);

  if (!userRecord) return null;

  const completedTasks = tasks.filter((task) => task.status === "Approved").length;
  const pendingTasks = tasks.filter((task) => task.status !== "Approved").length;
  const completedAttendance = attendance.filter((record) => record.logoutTime || record.status === "completed").length;
  const progress = toPercent(completedTasks, tasks.length);
  const attendancePercentage = toPercent(completedAttendance, attendance.length);
  const resumePath = profile?.resume?.path || userRecord.resumeUrl || "";

  return {
    id: String(userRecord._id),
    _id: String(userRecord._id),
    studentProfileId: profile?._id ? String(profile._id) : null,
    name: profile?.name || userRecord.name,
    internId: profile?.internId || "",
    domain: internship?.domain || profile?.internshipDomain || profile?.department || userRecord.department || "",
    email: profile?.email || userRecord.email,
    phone: profile?.phone || userRecord.phone || "",
    college: profile?.college || userRecord.collegeName || "",
    branch: profile?.branch || "",
    year: userRecord.yearOfStudy || "",
    internshipStatus: internship?.status || userRecord.status || "assigned",
    startDate: internship?.startDate || profile?.joiningDate || null,
    endDate: internship?.endDate || null,
    assignedMentor: mentor.fullName,
    technicalSkills: profile?.technicalSkills || userRecord.technicalSkills || [],
    softSkills: profile?.softSkills || userRecord.softSkills || [],
    customSkills: profile?.customSkills || userRecord.customSkills || [],
    cgpa: profile?.cgpa !== undefined ? profile.cgpa : userRecord.cgpa,
    projectsCompleted: profile?.projectsCompleted || userRecord.projectsCompleted || [],
    emergencyContact: profile?.emergencyContact || userRecord.emergencyContact || null,
    interestedDomains: profile?.interestedDomains || userRecord.interestedDomains || [],
    progress,
    tasksAssigned: tasks.length,
    completedTasks,
    pendingTasks,
    attendancePercentage,
    submittedReports: reports.length,
    documents: {
      resume: resumePath
        ? { label: profile?.resume?.originalName || "Resume", url: resumePath }
        : null,
      offerLetter: profile?.internId
        ? { label: "Offer Letter", url: "" }
        : null,
      certificate: certificate?.certificateUrl
        ? { label: "Internship Certificate", url: certificate.certificateUrl }
        : null
    },
    attendance: attendance.map((record) => ({
      id: record._id,
      date: record.date,
      loginTime: record.loginTime,
      logoutTime: record.logoutTime,
      status: record.status
    })),
    reports: reports.map((report) => ({
      id: report._id,
      submittedAt: report.submittedAt,
      workSummary: report.workSummary || report.workDone,
      hoursWorked: report.hoursWorked,
      status: report.status,
      files: report.files
    })),
    tasks: tasks.map((task) => ({
      id: task._id,
      title: task.title,
      deadline: task.deadline,
      status: task.status,
      priority: task.priority
    }))
  };
};

export const getMentorAssignedStudents = async (req, res, next) => {
  try {
    const { mentor, studentUserIds } = await getAssignedStudentUserIds(req.user._id);
    if (!mentor) {
      return res.json({
        students: [],
        pagination: { page: 1, limit: Number(req.query.limit) || 10, total: 0, pages: 1 },
        filters: { statuses: [], domains: [] }
      });
    }

    const summaries = (await Promise.all(
      studentUserIds.map((studentUserId) => buildMentorStudentSummary(studentUserId, mentor))
    )).filter(Boolean);

    const search = String(req.query.search || "").trim().toLowerCase();
    const status = String(req.query.status || "").trim();
    const domain = String(req.query.domain || "").trim().toLowerCase();
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);

    const filtered = summaries.filter((student) => {
      const matchesSearch = !search || [student.name, student.internId, student.email, student.phone]
        .some((value) => String(value || "").toLowerCase().includes(search));
      const matchesStatus = !status || student.internshipStatus === status;
      const matchesDomain = !domain || student.domain.toLowerCase().includes(domain);
      return matchesSearch && matchesStatus && matchesDomain;
    });

    const start = (page - 1) * limit;

    res.json({
      students: filtered.slice(start, start + limit),
      pagination: {
        page,
        limit,
        total: filtered.length,
        pages: Math.max(Math.ceil(filtered.length / limit), 1)
      },
      filters: {
        statuses: [...new Set(summaries.map((student) => student.internshipStatus).filter(Boolean))],
        domains: [...new Set(summaries.map((student) => student.domain).filter(Boolean))]
      }
    });
  } catch (error) {
    next(error);
  }
};

export const getMentorAssignedStudentById = async (req, res, next) => {
  try {
    const { mentor, studentUserIds } = await getAssignedStudentUserIds(req.user._id);
    if (!mentor) {
      res.status(404);
      throw new Error("Mentor profile not found");
    }

    if (!studentUserIds.includes(String(req.params.id))) {
      res.status(403);
      throw new Error("You cannot access students assigned to another mentor");
    }

    const student = await buildMentorStudentSummary(req.params.id, mentor);
    if (!student) {
      res.status(404);
      throw new Error("Student not found");
    }

    res.json({ student });
  } catch (error) {
    next(error);
  }
};

export const registerStudent = async (req, res, next) => {
  try {
    const existingStudent = await Student.findOne({ user: req.user._id });
    const student = await Student.findOneAndUpdate({ user: req.user._id }, await studentPayload(req, existingStudent), {
      new: true,
      runValidators: true,
      setDefaultsOnInsert: true,
      upsert: true
    });

    await syncStudentUser(req, student);
    res.status(201).json({ student });
  } catch (error) {
    next(error);
  }
};

export const getStudentProfile = async (req, res, next) => {
  try {
    const student = await Student.findOne({ user: req.user._id });
    const internship = student ? await Internship.findOne({ student: student._id }).populate("mentor", "name email").sort({ startDate: -1 }) : null;
    res.json({ student, internship });
  } catch (error) {
    next(error);
  }
};

export const getStudentDashboard = async (req, res, next) => {
  try {
    const student = await Student.findOne({ user: req.user._id }).populate("project");
    const [
      tasks,
      attendance,
      reports,
      performances,
      meetings,
      notifications,
      certificate,
      internship,
      review
    ] = await Promise.all([
      Task.find({ assignedTo: req.user._id }).populate("assignedBy", "name role").sort({ createdAt: -1 }),
      Attendance.find({ studentId: req.user._id }).sort({ date: -1 }),
      Report.find({ studentId: req.user._id }).sort({ submittedAt: -1 }),
      Performance.find({ studentId: req.user._id }).populate("mentorId", "name").sort({ reviewDate: -1 }),
      Meeting.find({ studentId: req.user._id, status: "Upcoming", scheduledAt: { $gte: new Date() } })
        .populate("mentorId", "name")
        .sort({ scheduledAt: 1 }),
      Notification.find({
        $or: [{ audience: "all" }, { audience: "student" }, { recipient: req.user._id }]
      }).populate("sentBy", "name role").sort({ createdAt: -1 }).limit(10),
      Certificate.findOne({ studentId: req.user._id }).sort({ issuedDate: -1 }),
      student
        ? Internship.findOne({ student: student._id }).populate("mentor", "name email").sort({ startDate: -1 })
        : null,
      student
        ? Review.findOne({ student: student._id })
        : null
    ]);

    const completedTasks = tasks.filter((task) => task.status === "Approved").length;
    const pendingTasks = tasks.filter((task) => task.status !== "Approved").length;
    const completedAttendance = attendance.filter((record) => record.logoutTime || record.status === "completed").length;
    const attendancePercentage = toPercent(completedAttendance, attendance.length);
    const approvedReports = reports.filter((report) => ["submitted", "approved"].includes(report.status)).length;
    const dailyReportPercentage = toPercent(approvedReports, Math.max(attendance.length, reports.length));
    const taskCompletionPercentage = toPercent(completedTasks, tasks.length);
    const latestPerformance = performances[0] || null;
    const performanceScore = latestPerformance?.totalScore || latestPerformance?.progressPercentage || 0;
    const internshipDays = internship?.startDate && internship?.endDate
      ? Math.max(Math.ceil((new Date(internship.endDate) - new Date(internship.startDate)) / (1000 * 60 * 60 * 24)), 1)
      : 48;
    const dayProgress = toPercent(completedAttendance, internshipDays);
    const overallProgress = Math.round((taskCompletionPercentage * 0.45) + (attendancePercentage * 0.25) + (dailyReportPercentage * 0.15) + (performanceScore * 0.15));

    const todayString = new Date().toISOString().slice(0, 10);
    const todayRecord = attendance.find((record) => record.date === todayString) || null;

    const todayLocalStr = new Date().toLocaleDateString("en-CA");
    const todayReport = reports.find(
      (r) => new Date(r.reportDate).toLocaleDateString("en-CA") === todayLocalStr
    ) || null;

    const latestTask = tasks[0] || null;
    const latestFeedback = performances.find((performance) => performance.remarks || performance.suggestions || performance.mentorFeedback) || null;
    const latestNotification = notifications[0] || null;
    const upcomingMeeting = meetings[0] || null;

    const attendanceTrend = getTrendBuckets(
      attendance,
      (record) => record.loginTime || record.createdAt,
      (record) => (record.logoutTime || record.status === "completed" ? 100 : 70)
    );
    const taskTrend = getTrendBuckets(
      tasks,
      (task) => task.updatedAt || task.createdAt,
      (task) => (task.status === "Approved" ? 100 : task.status === "Submitted" ? 65 : 25)
    );
    const progressTrend = attendanceTrend.map((bucket, index) => ({
      label: bucket.label,
      value: Math.round((bucket.value * 0.35) + ((taskTrend[index]?.value || 0) * 0.45) + (performanceScore * 0.2))
    }));

    res.json({
      profile: {
        name: student?.name || req.user.name,
        internId: student?.internId || "",
        domain: internship?.domain || student?.internshipDomain || student?.department || req.user.department || "",
        joiningDate: student?.joiningDate || internship?.startDate || null,
        approvedDate: req.user.approvedDate || null,
        mentor: internship?.mentor?.name || student?.assignedMentor || "",
        mentorUserId: internship?.mentor?._id || null,
        internshipId: internship?._id || null,
        project: student?.project || null,
        pendingProject: student?.pendingProject || null,
        applicationStatus: student?.applicationStatus || "none",
        paymentStatus: student?.paymentStatus || "none",
        transactionId: student?.transactionId || "",
        hasSubmittedReview: !!review,
        interestedDomains: student?.interestedDomains || req.user.interestedDomains || []
      },
      todayAttendance: todayRecord,
      todayReport: todayReport ? {
        _id: todayReport._id,
        reportDate: todayReport.reportDate,
        workDone: todayReport.workDone,
        hoursWorked: todayReport.hoursWorked,
        challengesFaced: todayReport.challengesFaced,
        planForTomorrow: todayReport.planForTomorrow,
        status: todayReport.status
      } : null,
      upcomingMeetings: meetings.map(meeting => ({
        _id: meeting._id,
        title: meeting.title,
        date: meeting.scheduledAt,
        link: meeting.meetingLink,
        mentor: meeting.mentorId?.name || "Mentor"
      })),
      documentVault: {
        resume: student?.resume?.path ? { label: student.resume.originalName || "Resume", url: student.resume.path } : null,
        offerLetter: student?.internId ? { label: "Offer Letter", url: "" } : null,
        certificate: certificate && certificate.status === "issued" ? { label: "Internship Certificate", url: "/student/document-vault" } : null
      },
      stats: {
        totalAssignedTasks: tasks.length,
        completedTasks,
        pendingTasks,
        attendancePercentage,
        performanceScore,
        upcomingMeetings: meetings.length
      },
      analytics: {
        taskCompletionPercentage,
        attendancePercentage,
        dailyReportSubmissionPercentage: dailyReportPercentage,
        overallInternshipProgressPercentage: Math.min(overallProgress, 100),
        dayProgress: Math.min(dayProgress, 100)
      },
      recentActivity: {
        latestTaskAssigned: latestTask
          ? {
            title: latestTask.title,
            status: latestTask.status,
            createdAt: latestTask.createdAt,
            mentor: latestTask.assignedBy?.name || "Mentor"
          }
          : null,
        latestMentorFeedback: latestFeedback
          ? {
            title: latestFeedback.grade || "Performance Feedback",
            message: latestFeedback.remarks || latestFeedback.suggestions || latestFeedback.mentorFeedback,
            score: latestFeedback.totalScore || latestFeedback.progressPercentage || latestFeedback.rating,
            createdAt: latestFeedback.reviewDate
          }
          : null,
        latestNotification: latestNotification
          ? {
            title: latestNotification.title,
            message: latestNotification.message,
            type: latestNotification.type,
            createdAt: latestNotification.createdAt
          }
          : null,
        upcomingMeeting: upcomingMeeting
          ? {
            title: upcomingMeeting.title,
            date: upcomingMeeting.scheduledAt,
            link: upcomingMeeting.meetingLink,
            mentor: upcomingMeeting.mentorId?.name || "Mentor"
          }
          : null
      },
      charts: {
        progressTrend,
        attendanceTrend,
        taskCompletionTrend: taskTrend
      }
    });
  } catch (error) {
    next(error);
  }
};

export const updateStudentProfile = async (req, res, next) => {
  try {
    const existingStudent = await Student.findOne({ user: req.user._id });
    const student = await Student.findOneAndUpdate({ user: req.user._id }, await studentPayload(req, existingStudent), {
      new: true,
      runValidators: true,
      setDefaultsOnInsert: true,
      upsert: true
    });

    await syncStudentUser(req, student);
    res.json({ student });
  } catch (error) {
    next(error);
  }
};

export const uploadStudentResume = async (req, res, next) => {
  try {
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

    const student = await Student.findOneAndUpdate(
      { user: req.user._id },
      {
        $set: {
          user: req.user._id,
          name: req.user.name,
          email: req.user.email,
          phone: req.user.phone,
          resume
        },
        $setOnInsert: {
          internId: await generateInternId("student")
        }
      },
      {
        new: true,
        runValidators: true,
        setDefaultsOnInsert: true,
        upsert: true
      }
    );

    await User.findByIdAndUpdate(req.user._id, { resumeUrl: resume.path });

    res.status(201).json({ student, resume });
  } catch (error) {
    next(error);
  }
};

