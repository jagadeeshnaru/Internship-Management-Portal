import Meeting from "../models/Meeting.js";
import Mentor from "../models/Mentor.js";
import Notification from "../models/Notification.js";
import User from "../models/User.js";

const getMentorStudentIds = async (userId) => {
  const mentor = await Mentor.findOne({ user: userId }).select("assignedStudents");
  return mentor?.assignedStudents?.map(String) || [];
};

const assertMentorCanAccessStudents = async (req, res, studentIds) => {
  if (req.user.role !== "mentor") return;

  const assignedStudentIds = await getMentorStudentIds(req.user._id);
  const invalidIds = studentIds.filter(id => !assignedStudentIds.includes(String(id)));

  if (invalidIds.length > 0) {
    const admins = await User.find({ _id: { $in: invalidIds }, role: { $in: ["admin", "company-admin"] } });
    const adminIds = admins.map(a => String(a._id));
    const nonAdminInvalidIds = invalidIds.filter(id => !adminIds.includes(String(id)));

    if (nonAdminInvalidIds.length > 0) {
      res.status(403);
      throw new Error("You can only manage meetings for your assigned students or administrators");
    }
  }
};

const buildMeetingQuery = async (req) => {
  const query = {};
  const { status, studentId, search, from, to } = req.query;

  if (req.user.role === "student") {
    query.$or = [
      { studentId: req.user._id },
      { studentIds: req.user._id }
    ];
  }
  if (req.user.role === "mentor") {
    query.$or = [
      { mentorId: req.user._id },
      { mentorIds: req.user._id }
    ];
  }
  if (status) query.status = status;
  if (studentId) {
    query.$or = [
      { studentId: studentId },
      { studentIds: studentId }
    ];
  }
  if (search) query.title = { $regex: search, $options: "i" };
  if (from || to) {
    query.scheduledAt = {};
    if (from) query.scheduledAt.$gte = new Date(from);
    if (to) query.scheduledAt.$lte = new Date(to);
  }

  if (req.user.role === "mentor" && studentId) {
    const mentorAssignedIds = await getMentorStudentIds(req.user._id);
    if (!mentorAssignedIds.includes(String(studentId))) {
      query.$or = [
        { studentId: { $in: [] } },
        { studentIds: { $in: [] } }
      ];
    }
  }

  return query;
};

export const createMeeting = async (req, res, next) => {
  try {
    const studentIds = req.body.studentIds || (req.body.studentId ? [req.body.studentId] : []);
    const mentorIds = req.body.mentorIds || (req.body.mentorId ? [req.body.mentorId] : []);

    if (req.user.role === "mentor") {
      if (studentIds.length === 0) {
        res.status(400);
        throw new Error("Student or participant is required");
      }
      if (!mentorIds.includes(String(req.user._id))) {
        mentorIds.push(req.user._id);
      }
    }

    await assertMentorCanAccessStudents(req, res, studentIds);

    const meeting = await Meeting.create({
      ...req.body,
      studentIds,
      studentId: studentIds[0] || req.body.studentId,
      mentorIds,
      mentorId: mentorIds[0] || req.body.mentorId || (req.user.role === "mentor" ? req.user._id : undefined)
    });

    if (meeting.studentIds && meeting.studentIds.length > 0) {
      await Promise.all(
        meeting.studentIds.map(async (studentId) => {
          const recipient = await User.findById(studentId);
          if (recipient && recipient.role === "student") {
            await Notification.create({
              title: "Meeting Scheduled",
              message: `${meeting.title} is scheduled for ${new Date(meeting.scheduledAt).toLocaleString()}.`,
              type: "Meeting Reminder",
              audience: "student",
              recipient: studentId,
              sentBy: req.user._id,
              sentAt: new Date(),
              deliveryStatus: "Sent"
            });
          }
        })
      );
    }

    await meeting.populate(["studentId", "studentIds", "mentorId", "mentorIds"]);
    res.status(201).json({ meeting });
  } catch (error) {
    next(error);
  }
};

export const getMeetings = async (req, res, next) => {
  try {
    // Auto-complete check: Move to Completed if scheduledTime has passed by > 1 hour and meeting is not Cancelled
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const expiredMeetings = await Meeting.find({
      status: "Upcoming",
      scheduledAt: { $lt: oneHourAgo }
    });

    if (expiredMeetings.length > 0) {
      await Meeting.updateMany(
        { _id: { $in: expiredMeetings.map(m => m._id) } },
        { status: "Completed" }
      );

      for (const meeting of expiredMeetings) {
        const recipients = meeting.studentIds && meeting.studentIds.length > 0
          ? meeting.studentIds
          : (meeting.studentId ? [meeting.studentId] : []);
        
        await Promise.all(
          recipients.map(async (studentId) => {
            const recipient = await User.findById(studentId);
            if (recipient && recipient.role === "student") {
              await Notification.create({
                title: "Meeting Completed",
                message: `The meeting "${meeting.title}" was marked as Completed (scheduled time passed).`,
                type: "Meeting Reminder",
                audience: "student",
                recipient: studentId,
                sentBy: meeting.mentorId || req.user._id,
                sentAt: new Date(),
                deliveryStatus: "Sent"
              });
            }
          })
        );
      }
    }

    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 100);
    const sortBy = req.query.sortBy || "scheduledAt";
    const sortOrder = req.query.sortOrder === "desc" ? -1 : 1;
    const query = await buildMeetingQuery(req);

    const meetings = await Meeting.find(query)
      .populate("studentId", "name email")
      .populate("studentIds", "name email")
      .populate("mentorId", "name email")
      .populate("mentorIds", "name email")
      .sort({ [sortBy]: sortOrder })
      .skip((page - 1) * limit)
      .limit(limit);
    const total = await Meeting.countDocuments(query);

    res.json({ meetings, pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 } });
  } catch (error) {
    next(error);
  }
};

export const updateMeeting = async (req, res, next) => {
  try {
    const meeting = await Meeting.findById(req.params.id);
    if (!meeting) {
      res.status(404);
      throw new Error("Meeting not found");
    }

    const isMeetingMentor = String(meeting.mentorId) === String(req.user._id) || 
                            (meeting.mentorIds && meeting.mentorIds.map(String).includes(String(req.user._id)));
    if (req.user.role === "mentor" && !isMeetingMentor) {
      res.status(403);
      throw new Error("You can only manage your own meetings");
    }

    const studentIds = req.body.studentIds || (req.body.studentId ? [req.body.studentId] : meeting.studentIds || []);
    const mentorIds = req.body.mentorIds || (req.body.mentorId ? [req.body.mentorId] : meeting.mentorIds || []);
    await assertMentorCanAccessStudents(req, res, studentIds);

    Object.assign(meeting, {
      title: req.body.title ?? meeting.title,
      description: req.body.description ?? meeting.description,
      studentId: studentIds[0] || req.body.studentId || meeting.studentId,
      studentIds,
      scheduledAt: req.body.scheduledAt ?? meeting.scheduledAt,
      meetingLink: req.body.meetingLink ?? meeting.meetingLink,
      status: req.body.status ?? meeting.status,
      type: req.body.type ?? meeting.type,
      mentorIds,
      mentorId: mentorIds[0] || req.body.mentorId || meeting.mentorId
    });

    await meeting.save();

    if (meeting.studentIds && meeting.studentIds.length > 0 && ["Cancelled", "Completed", "Upcoming"].includes(meeting.status)) {
      await Promise.all(
        meeting.studentIds.map(async (studentId) => {
          const recipient = await User.findById(studentId);
          if (recipient && recipient.role === "student") {
            await Notification.create({
              title: `Meeting ${meeting.status}`,
              message: `${meeting.title} is now marked as ${meeting.status}.`,
              type: "Meeting Reminder",
              audience: "student",
              recipient: studentId,
              sentBy: req.user._id,
              sentAt: new Date(),
              deliveryStatus: "Sent"
            });
          }
        })
      );
    }

    await meeting.populate("studentId", "name email");
    await meeting.populate("studentIds", "name email");
    await meeting.populate("mentorId", "name email");
    await meeting.populate("mentorIds", "name email");
    res.json({ meeting });
  } catch (error) {
    next(error);
  }
};

export const deleteMeeting = async (req, res, next) => {
  try {
    const meeting = await Meeting.findById(req.params.id);
    if (!meeting) {
      res.status(404);
      throw new Error("Meeting not found");
    }

    const isMeetingMentor = String(meeting.mentorId) === String(req.user._id) || 
                            (meeting.mentorIds && meeting.mentorIds.map(String).includes(String(req.user._id)));
    if (req.user.role === "mentor" && !isMeetingMentor) {
      res.status(403);
      throw new Error("You can only cancel your own meetings");
    }

    meeting.status = "Cancelled";
    await meeting.save();

    const recipients = meeting.studentIds && meeting.studentIds.length > 0
      ? meeting.studentIds
      : (meeting.studentId ? [meeting.studentId] : []);

    await Promise.all(
      recipients.map(async (studentId) => {
        const recipient = await User.findById(studentId);
        if (recipient && recipient.role === "student") {
          await Notification.create({
            title: "Meeting Cancelled",
            message: `The meeting "${meeting.title}" has been cancelled.`,
            type: "Meeting Reminder",
            audience: "student",
            recipient: studentId,
            sentBy: req.user._id,
            sentAt: new Date(),
            deliveryStatus: "Sent"
          });
        }
      })
    );

    res.json({ meeting });
  } catch (error) {
    next(error);
  }
};
