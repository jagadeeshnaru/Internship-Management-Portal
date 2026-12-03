import Notification from "../models/Notification.js";
import Mentor from "../models/Mentor.js";

const getMentorStudentIds = async (userId) => {
  const mentor = await Mentor.findOne({ user: userId }).select("assignedStudents");
  return mentor?.assignedStudents?.map(String) || [];
};

const buildVisibleQuery = async (req) => {
  const { search, type, deliveryStatus } = req.query;
  const query = {
    $or: [{ audience: "all" }, { audience: req.user.role }, { recipient: req.user._id }, { sentBy: req.user._id }]
  };

  if (req.user.role === "mentor") {
    const studentIds = await getMentorStudentIds(req.user._id);
    query.$or = [
      { recipient: req.user._id },
      { sentBy: req.user._id },
      { audience: "mentor" },
      { audience: "all" },
      { recipient: { $in: studentIds } }
    ];
  }

  if (search) {
    query.$and = [
      {
        $or: [
          { title: { $regex: search, $options: "i" } },
          { message: { $regex: search, $options: "i" } }
        ]
      }
    ];
  }
  if (type) query.type = type;
  if (deliveryStatus) query.deliveryStatus = deliveryStatus;

  return query;
};

export const createNotification = async (req, res, next) => {
  try {
    if (req.user.role === "mentor") {
      if (!req.body.recipient) {
        res.status(400);
        throw new Error("Select an assigned student recipient");
      }

      const studentIds = await getMentorStudentIds(req.user._id);
      if (!studentIds.includes(String(req.body.recipient))) {
        res.status(403);
        throw new Error("Mentors can only send notifications to assigned students");
      }
    }

    const scheduledAt = req.body.scheduledAt ? new Date(req.body.scheduledAt) : null;
    const isScheduled = scheduledAt && scheduledAt > new Date();
    const notification = await Notification.create({
      ...req.body,
      audience: req.user.role === "mentor" ? "student" : req.body.audience || "all",
      sentBy: req.user._id,
      scheduledAt,
      sentAt: isScheduled ? undefined : new Date(),
      deliveryStatus: isScheduled ? "Scheduled" : "Sent"
    });
    res.status(201).json({ notification });
  } catch (error) {
    next(error);
  }
};

export const getNotifications = async (req, res, next) => {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 100);
    const sortBy = req.query.sortBy || "createdAt";
    const sortOrder = req.query.sortOrder === "asc" ? 1 : -1;
    const query = await buildVisibleQuery(req);

    const notifications = await Notification.find(query)
      .populate("sentBy", "name role")
      .populate("recipient", "name email role")
      .populate("readBy", "name role")
      .sort({ [sortBy]: sortOrder })
      .skip((page - 1) * limit)
      .limit(limit);
    const total = await Notification.countDocuments(query);

    res.json({ notifications, pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 } });
  } catch (error) {
    next(error);
  }
};

export const markNotificationRead = async (req, res, next) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      {
        _id: req.params.id,
        $or: [{ audience: "all" }, { audience: req.user.role }, { recipient: req.user._id }]
      },
      { $addToSet: { readBy: req.user._id }, deliveryStatus: "Read" },
      { new: true }
    )
      .populate("sentBy", "name role")
      .populate("recipient", "name email role")
      .populate("readBy", "name role");

    if (!notification) {
      res.status(404);
      throw new Error("Notification not found");
    }

    res.json({ notification });
  } catch (error) {
    next(error);
  }
};

export const updateNotification = async (req, res, next) => {
  try {
    const notification = await Notification.findById(req.params.id);
    if (!notification) {
      res.status(404);
      throw new Error("Notification not found");
    }

    if (req.user.role === "mentor" && String(notification.sentBy) !== String(req.user._id)) {
      res.status(403);
      throw new Error("You can only edit notifications you created");
    }

    if (req.user.role === "mentor" && req.body.recipient) {
      const studentIds = await getMentorStudentIds(req.user._id);
      if (!studentIds.includes(String(req.body.recipient))) {
        res.status(403);
        throw new Error("Mentors can only send notifications to assigned students");
      }
    }

    const scheduledAt = req.body.scheduledAt ? new Date(req.body.scheduledAt) : notification.scheduledAt;
    Object.assign(notification, {
      title: req.body.title ?? notification.title,
      message: req.body.message ?? notification.message,
      type: req.body.type ?? notification.type,
      recipient: req.body.recipient ?? notification.recipient,
      audience: req.user.role === "mentor" ? "student" : req.body.audience ?? notification.audience,
      scheduledAt,
      deliveryStatus: scheduledAt && scheduledAt > new Date() ? "Scheduled" : req.body.deliveryStatus ?? notification.deliveryStatus,
      sentAt: scheduledAt && scheduledAt > new Date() ? notification.sentAt : notification.sentAt || new Date()
    });

    await notification.save();
    res.json({ notification });
  } catch (error) {
    next(error);
  }
};

export const deleteNotification = async (req, res, next) => {
  try {
    const notification = await Notification.findById(req.params.id);
    if (!notification) {
      res.status(404);
      throw new Error("Notification not found");
    }
    await Notification.findByIdAndDelete(req.params.id);
    res.json({ message: "Notification deleted successfully" });
  } catch (error) {
    next(error);
  }
};
