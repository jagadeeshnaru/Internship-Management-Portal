import Attendance from "../models/Attendance.js";
import LeaveRequest from "../models/LeaveRequest.js";
import Mentor from "../models/Mentor.js";

const todayKey = () => new Date().toISOString().slice(0, 10);

export const checkIn = async (req, res, next) => {
  try {
    const attendance = await Attendance.findOneAndUpdate(
      { studentId: req.user._id, date: todayKey() },
      { $setOnInsert: { studentId: req.user._id, date: todayKey(), loginTime: new Date(), status: "checked-in" } },
      { new: true, upsert: true, runValidators: true }
    );
    res.status(201).json({ attendance });
  } catch (error) {
    next(error);
  }
};

export const checkOut = async (req, res, next) => {
  try {
    const attendance = await Attendance.findOneAndUpdate(
      { studentId: req.user._id, date: todayKey() },
      { logoutTime: new Date(), status: "completed" },
      { new: true, runValidators: true }
    );
    if (!attendance) {
      res.status(404);
      throw new Error("Check-in record not found for today");
    }
    res.json({ attendance });
  } catch (error) {
    next(error);
  }
};

export const getAttendance = async (req, res, next) => {
  try {
    const query = {};
    if (req.user.role === "student") {
      query.studentId = req.user._id;
    } else if (req.user.role === "mentor") {
      const mentor = await Mentor.findOne({ user: req.user._id });
      const studentIds = mentor ? mentor.assignedStudents : [];
      if (req.query.studentId) {
        if (studentIds.map(String).includes(String(req.query.studentId))) {
          query.studentId = req.query.studentId;
        } else {
          query.studentId = null;
        }
      } else {
        query.studentId = { $in: studentIds };
      }
    } else {
      if (req.query.studentId) query.studentId = req.query.studentId;
    }

    if (req.query.date) query.date = req.query.date;
    const attendance = await Attendance.find(query).populate("studentId", "name email").sort({ date: -1 });
    res.json({ attendance });
  } catch (error) {
    next(error);
  }
};

export const attendanceAnalytics = async (_req, res, next) => {
  try {
    const records = await Attendance.find();
    const completed = records.filter((record) => record.logoutTime).length;
    const percentage = records.length ? Math.round((completed / records.length) * 100) : 0;
    res.json({ totalRecords: records.length, completedDays: completed, attendancePercentage: percentage });
  } catch (error) {
    next(error);
  }
};

const getVisibleStudentFilter = async (req) => {
  if (req.user.role === "student") return req.user._id;

  if (req.user.role === "mentor") {
    const mentor = await Mentor.findOne({ user: req.user._id });
    return { $in: mentor ? mentor.assignedStudents : [] };
  }

  return null;
};

export const createLeaveRequest = async (req, res, next) => {
  try {
    const { requestType, fromDate, toDate, reason } = req.body;
    const start = new Date(fromDate);
    const end = new Date(toDate);

    if (!requestType || !fromDate || !toDate || !reason?.trim()) {
      res.status(400);
      throw new Error("Request type, dates, and reason are required");
    }

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
      res.status(400);
      throw new Error("Please select a valid date range");
    }

    const totalDays = Math.ceil(Math.abs(end - start) / (1000 * 60 * 60 * 24)) + 1;
    const leaveRequest = await LeaveRequest.create({
      studentId: req.user._id,
      requestType,
      fromDate: start,
      toDate: end,
      totalDays,
      reason,
      status: "Pending",
      adminNote: "Awaiting review"
    });

    await leaveRequest.populate("studentId", "name email department");
    res.status(201).json({ leaveRequest });
  } catch (error) {
    next(error);
  }
};

export const getLeaveRequests = async (req, res, next) => {
  try {
    const query = {};
    const visibleStudentFilter = await getVisibleStudentFilter(req);

    if (visibleStudentFilter) query.studentId = visibleStudentFilter;
    if (req.query.status) query.status = req.query.status;
    if (req.query.studentId && req.user.role !== "student") {
      if (
        req.user.role === "mentor" &&
        !visibleStudentFilter?.$in?.map(String).includes(String(req.query.studentId))
      ) {
        query.studentId = null;
      } else {
        query.studentId = req.query.studentId;
      }
    }

    const leaveRequests = await LeaveRequest.find(query)
      .populate("studentId", "name email department")
      .populate("reviewedBy", "name email role")
      .sort({ createdAt: -1 });

    res.json({ leaveRequests });
  } catch (error) {
    next(error);
  }
};

export const reviewLeaveRequest = async (req, res, next) => {
  try {
    const { status, adminNote } = req.body;

    if (!["Approved", "Rejected"].includes(status)) {
      res.status(400);
      throw new Error("Invalid review status. Must be Approved or Rejected");
    }

    const query = { _id: req.params.id };
    const visibleStudentFilter = await getVisibleStudentFilter(req);
    if (visibleStudentFilter) query.studentId = visibleStudentFilter;

    const leaveRequest = await LeaveRequest.findOneAndUpdate(
      query,
      {
        status,
        adminNote: adminNote?.trim() || `${status} by ${req.user.role}`,
        reviewedBy: req.user._id,
        reviewedAt: new Date()
      },
      { new: true, runValidators: true }
    )
      .populate("studentId", "name email department")
      .populate("reviewedBy", "name email role");

    if (!leaveRequest) {
      res.status(404);
      throw new Error("Leave request not found");
    }

    res.json({ leaveRequest });
  } catch (error) {
    next(error);
  }
};
