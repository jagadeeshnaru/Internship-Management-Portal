import User from "../models/User.js";
import Mentor from "../models/Mentor.js";
import Student from "../models/Student.js";
import Internship from "../models/Internship.js";
import Attendance from "../models/Attendance.js";
import Meeting from "../models/Meeting.js";
import Notification from "../models/Notification.js";
import Performance from "../models/Performance.js";
import Report from "../models/Report.js";
import Task from "../models/Task.js";

const splitList = (value) => {
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean);
  if (!value) return [];
  return String(value).split(",").map((item) => item.trim()).filter(Boolean);
};

const toPercent = (value, total) => (total ? Math.round((value / total) * 100) : 0);

const todayRange = () => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { start, end, key: start.toISOString().slice(0, 10) };
};

const formatRelativeTime = (date) => {
  if (!date) return "";
  const diffMs = Date.now() - new Date(date).getTime();
  const diffMinutes = Math.max(0, Math.round(diffMs / 60000));
  if (diffMinutes < 1) return "Just now";
  if (diffMinutes < 60) return `${diffMinutes} min ago`;
  const diffHours = Math.round(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} hr ago`;
  const diffDays = Math.round(diffHours / 24);
  return `${diffDays} day${diffDays === 1 ? "" : "s"} ago`;
};

export const getAdminDashboard = async (_req, res, next) => {
  try {
    const { start, end, key } = todayRange();

    const [
      totalStudents,
      totalMentors,
      totalApplications,
      internships,
      tasks,
      attendanceRecords,
      reports,
      performances,
      meetingsToday,
      upcomingMeetings,
      notifications,
      students
    ] = await Promise.all([
      User.countDocuments({ role: "student" }),
      User.countDocuments({ role: "mentor" }),
      User.countDocuments({ role: { $in: ["student", "mentor"] } }),
      Internship.find().lean(),
      Task.find().lean(),
      Attendance.find().lean(),
      Report.find().populate("studentId", "name email department").lean(),
      Performance.find().lean(),
      Meeting.countDocuments({ scheduledAt: { $gte: start, $lt: end }, status: { $ne: "Cancelled" } }),
      Meeting.find({ scheduledAt: { $gte: start }, status: { $ne: "Cancelled" } })
        .sort({ scheduledAt: 1 })
        .limit(3)
        .lean(),
      Notification.find().sort({ createdAt: -1 }).limit(3).lean(),
      User.find({ role: "student" }).select("name email department status createdAt approvedDate").sort({ createdAt: -1 }).lean()
    ]);

    const activeInternships = internships.filter((item) => item.status === "active").length;
    const completedInternships = internships.filter((item) => item.status === "completed").length;
    const pendingTasks = tasks.filter((task) => ["Assigned", "In Progress", "Submitted", "Under Review", "Pending"].includes(task.status)).length;
    const approvedTasks = tasks.filter((task) => task.status === "Approved").length;
    const completedAttendance = attendanceRecords.filter((record) => record.logoutTime || record.status === "completed").length;
    const reportsToday = reports.filter((report) => {
      const reportDate = report.reportDate ? new Date(report.reportDate) : null;
      return reportDate && reportDate >= start && reportDate < end;
    });
    const averagePerformance = performances.length
      ? Math.round(performances.reduce((sum, review) => sum + (Number(review.totalScore) || 0), 0) / performances.length)
      : 0;

    const domainCounts = students.reduce((acc, student) => {
      const label = student.department?.trim() || "Unassigned";
      acc[label] = (acc[label] || 0) + 1;
      return acc;
    }, {});
    const domainBreakdown = Object.entries(domainCounts)
      .map(([label, count]) => ({ label, count, pct: toPercent(count, totalStudents) }))
      .sort((a, b) => b.count - a.count);

    const topDomain = domainBreakdown[0]?.label || "No student data";
    const progressTotal = internships.length || tasks.length;
    const progressDone = internships.length ? completedInternships : approvedTasks;
    const completionRate = toPercent(progressDone, progressTotal);

    res.json({
      stats: {
        totalStudents,
        totalMentors,
        activeInternships,
        pendingTasks,
        attendancePct: toPercent(completedAttendance, attendanceRecords.length),
        completionRate,
        reportsToday: reportsToday.length,
        meetingsToday,
        totalApplications,
        averagePerformance,
        topDomain,
        todayLabel: start.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }),
        todayWeekday: start.toLocaleDateString("en-IN", { weekday: "long" })
      },
      students,
      reports,
      domainBreakdown,
      internshipProgress: {
        overall: completionRate,
        onTrack: activeInternships,
        completed: completedInternships,
        pending: internships.filter((item) => ["assigned", "on-hold"].includes(item.status)).length
      },
      upcomingMeetings: upcomingMeetings.map((meeting) => ({
        title: meeting.title,
        date: meeting.scheduledAt,
        type: meeting.type,
        status: meeting.status
      })),
      notifications: notifications.map((notification) => ({
        title: notification.title,
        message: notification.message,
        time: formatRelativeTime(notification.createdAt)
      })),
      recentActivities: [
        ...reports.slice(0, 2).map((report) => ({
          title: `${report.studentId?.name || "Student"} uploaded a report`,
          subtitle: report.workSummary || report.workDone || "Daily progress report",
          time: formatRelativeTime(report.createdAt || report.submittedAt)
        })),
        ...tasks.slice(0, 2).map((task) => ({
          title: task.title,
          subtitle: `Task is ${task.status}`,
          time: formatRelativeTime(task.updatedAt || task.createdAt)
        }))
      ].slice(0, 4),
      todayKey: key
    });
  } catch (error) {
    next(error);
  }
};

export const getUsers = async (req, res, next) => {
  try {
    let query = req.query.role ? { role: req.query.role } : {};
    
    // Scoping for mentor: only get their assigned students
    if (req.user.role === "mentor" && req.query.role === "student") {
      const mentor = await Mentor.findOne({ user: req.user._id });
      if (mentor) {
        query._id = { $in: mentor.assignedStudents };
      } else {
        query._id = { $in: [] };
      }
    }
    
    const users = await User.find(query).sort({ createdAt: -1 });
    
    // If getting students, include their assigned mentor details
    if (req.query.role === "student") {
      const studentProfiles = await Student.find();
      const mentors = await Mentor.find().populate("user", "name");
      
      const mappedUsers = users.map((user) => {
        const safeUser = user.toSafeObject();
        const profile = studentProfiles.find(p => String(p.user) === String(user._id));
        if (profile) {
          safeUser.studentProfileId = profile._id;
          safeUser.assignedMentor = profile.assignedMentor || "";
          safeUser.rollNumber = profile.rollNumber || "";
          safeUser.internId = profile.internId || "";
          safeUser.project = profile.project || null;
          safeUser.internshipDomain = profile.internshipDomain || "";
          safeUser.technicalSkills = profile.technicalSkills || user.technicalSkills || [];
          safeUser.softSkills = profile.softSkills || user.softSkills || [];
          safeUser.customSkills = profile.customSkills || user.customSkills || [];
          safeUser.cgpa = profile.cgpa !== undefined ? profile.cgpa : user.cgpa;
          safeUser.projectsCompleted = profile.projectsCompleted || user.projectsCompleted || [];
          safeUser.emergencyContact = profile.emergencyContact || user.emergencyContact || null;
          safeUser.interestedDomains = profile.interestedDomains || user.interestedDomains || [];
          const mentor = mentors.find(m => String(m._id) === String(profile.assignedMentor));
          safeUser.mentorName = mentor ? mentor.fullName : "";
          safeUser.resumeUrl = user.resumeUrl || profile.resume?.path || "";
        } else {
          safeUser.studentProfileId = "";
          safeUser.assignedMentor = "";
          safeUser.rollNumber = "";
          safeUser.internId = "";
          safeUser.project = null;
          safeUser.internshipDomain = "";
          safeUser.technicalSkills = user.technicalSkills || [];
          safeUser.softSkills = user.softSkills || [];
          safeUser.customSkills = user.customSkills || [];
          safeUser.cgpa = user.cgpa;
          safeUser.projectsCompleted = user.projectsCompleted || [];
          safeUser.emergencyContact = user.emergencyContact || null;
          safeUser.interestedDomains = user.interestedDomains || [];
          safeUser.mentorName = "";
          safeUser.resumeUrl = user.resumeUrl || "";
        }
        return safeUser;
      });
      return res.json({ users: mappedUsers });
    }
    
    const studentProfiles = await Student.find();
    const mappedUsers = users.map((user) => {
      const safeUser = user.toSafeObject();
      if (user.role === "student") {
        const profile = studentProfiles.find(p => String(p.user) === String(user._id));
        safeUser.resumeUrl = user.resumeUrl || profile?.resume?.path || "";
      }
      return safeUser;
    });
    
    res.json({ users: mappedUsers });
  } catch (error) {
    next(error);
  }
};

export const updateUser = async (req, res, next) => {
  try {
    // Scoping check for mentor: can only update assigned students
    if (req.user.role === "mentor") {
      const mentor = await Mentor.findOne({ user: req.user._id });
      const isAssigned = mentor?.assignedStudents.map(String).includes(String(req.params.id));
      if (!isAssigned) {
        res.status(403);
        throw new Error("You do not have permission to update this student");
      }
    }

    const updates = {};
    [
      "name", "phone", "department", "github", "linkedin", "profileImage",
      "status", "gender", "collegeName", "yearOfStudy", "internshipMode", "portfolioUrl",
      "resumeUrl", "approvedDate", "technicalSkills", "softSkills", "customSkills",
      "cgpa", "projectsCompleted", "emergencyContact", "interestedDomains"
    ].forEach((field) => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });
    if (req.body.role !== undefined) {
      if (req.user.role !== "admin") {
        res.status(403);
        throw new Error("Only system administrators can change user roles");
      }
      updates.role = req.body.role;
    }
    if (req.body.skills !== undefined) updates.skills = splitList(req.body.skills);

    if (req.body.status === "approved") {
      const existingUser = await User.findById(req.params.id);
      if (existingUser && existingUser.status !== "approved" && !req.body.approvedDate) {
        updates.approvedDate = new Date();
      }
    }

    const user = await User.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
    if (!user) {
      res.status(404);
      throw new Error("User not found");
    }

    // Sync Student Profile
    if (user.role === "student") {
      await Student.findOneAndUpdate(
        { user: user._id },
        {
          name: user.name,
          email: user.email,
          phone: user.phone,
          department: user.department,
          college: user.collegeName,
          skills: user.skills || [],
          technicalSkills: user.technicalSkills || [],
          softSkills: user.softSkills || [],
          customSkills: user.customSkills || [],
          cgpa: user.cgpa,
          projectsCompleted: user.projectsCompleted || [],
          emergencyContact: user.emergencyContact || null,
          interestedDomains: user.interestedDomains || []
        },
        { new: true, setDefaultsOnInsert: true, upsert: true }
      );
    }

    // Sync student-mentor assignment if requested by admin
    if (user.role === "student" && req.body.assignedMentor !== undefined) {
      const newMentorId = req.body.assignedMentor; // Mentor's _id or ""
      const studentProfile = await Student.findOne({ user: user._id });
      if (studentProfile) {
        const oldMentorId = studentProfile.assignedMentor;
        if (String(oldMentorId) !== String(newMentorId)) {
          // Remove student from old mentor
          if (oldMentorId) {
            await Mentor.findByIdAndUpdate(oldMentorId, {
              $pull: { assignedStudents: user._id }
            });
          }
          // Add student to new mentor
          if (newMentorId) {
            await Mentor.findByIdAndUpdate(newMentorId, {
              $addToSet: { assignedStudents: user._id }
            });
          }
          studentProfile.assignedMentor = newMentorId;
          await studentProfile.save();

          // Sync all internship documents for this student to the correct mentor user reference
          const mentorDoc = newMentorId ? await Mentor.findById(newMentorId) : null;
          await Internship.updateMany(
            { student: studentProfile._id },
            { $set: { mentor: mentorDoc ? mentorDoc.user : null } }
          );
        }
      }
    }

    res.json({ user: user.toSafeObject() });
  } catch (error) {
    next(error);
  }
};

export const removeUser = async (req, res, next) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) {
      res.status(404);
      throw new Error("User not found");
    }

    if (user.role === "student") {
      const studentProfile = await Student.findOneAndDelete({ user: user._id });
      await Mentor.updateMany({ assignedStudents: user._id }, { $pull: { assignedStudents: user._id } });
      if (studentProfile) {
        await Internship.deleteMany({ student: studentProfile._id });
      }
    } else if (user.role === "mentor") {
      const mentorProfile = await Mentor.findOneAndDelete({ user: user._id });
      if (mentorProfile) {
        await Student.updateMany(
          { assignedMentor: String(mentorProfile._id) },
          { $set: { assignedMentor: "" } }
        );
      }
      await Internship.updateMany({ mentor: user._id }, { $set: { mentor: null } });
    }

    res.json({ message: "User removed successfully" });
  } catch (error) {
    next(error);
  }
};
