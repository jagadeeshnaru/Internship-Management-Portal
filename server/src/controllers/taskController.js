import Task from "../models/Task.js";
import TaskSubmission from "../models/TaskSubmission.js";
import Mentor from "../models/Mentor.js";
import Notification from "../models/Notification.js";

const scopeForRole = async (req) => {
  if (req.user.role === "student") return { assignedTo: req.user._id };
  if (req.user.role === "mentor") {
    const mentor = await Mentor.findOne({ user: req.user._id });
    if (mentor) {
      return { assignedTo: { $in: mentor.assignedStudents } };
    }
    return { _id: null };
  }
  return {};
};

const canMentorAccessStudent = async (mentorUserId, studentId) => {
  const mentor = await Mentor.findOne({ user: mentorUserId });
  return Boolean(mentor?.assignedStudents.map(String).includes(String(studentId)));
};

const normalizeAssignedStudents = (assignedTo) => {
  if (Array.isArray(assignedTo)) return assignedTo.filter(Boolean);
  if (!assignedTo) return [];

  try {
    const parsed = JSON.parse(assignedTo);
    if (Array.isArray(parsed)) return parsed.filter(Boolean);
  } catch {
    // Fall back to comma-separated or single ID values.
  }

  return String(assignedTo).split(",").map((studentId) => studentId.trim()).filter(Boolean);
};

export const createTask = async (req, res, next) => {
  try {
    const attachments = [];
    if (req.files?.length) {
      attachments.push(...req.files.map((file) => `/uploads/work/${file.filename}`));
    } else if (req.file) {
      attachments.push(`/uploads/work/${req.file.filename}`);
    }

    const assignedStudents = normalizeAssignedStudents(req.body.assignedTo);
    if (!assignedStudents.length) {
      res.status(400);
      throw new Error("At least one intern must be selected");
    }

    if (req.user.role === "mentor") {
      const mentor = await Mentor.findOne({ user: req.user._id });
      const allowedIds = mentor?.assignedStudents.map(String) || [];
      const hasUnassignedStudent = assignedStudents.some((studentId) => !allowedIds.includes(String(studentId)));
      if (hasUnassignedStudent) {
        res.status(403);
        throw new Error("You can only assign tasks to your assigned students");
      }
    }

    const taskPayload = {
      title: req.body.title,
      description: req.body.description || "",
      instructions: req.body.instructions || "",
      deadline: req.body.deadline,
      priority: req.body.priority || "Medium",
      assignedBy: req.user._id,
      attachments
    };

    const createdTasks = await Task.insertMany(
      assignedStudents.map((studentId) => ({
        ...taskPayload,
        assignedTo: studentId
      }))
    );

    const tasks = await Task.find({ _id: { $in: createdTasks.map((task) => task._id) } })
      .populate("assignedTo", "name email role department")
      .populate("assignedBy", "name email role");

    await Notification.insertMany(
      tasks.map((task) => ({
        title: "New task assigned",
        message: `${req.user.name} assigned "${task.title}" due ${new Date(task.deadline).toLocaleDateString()}.`,
        audience: "student",
        recipient: task.assignedTo._id,
        sentBy: req.user._id
      }))
    );

    res.status(201).json({ task: tasks[0], tasks });
  } catch (error) {
    next(error);
  }
};

export const getTasks = async (req, res, next) => {
  try {
    const query = await scopeForRole(req);
    const tasks = await Task.find(query)
      .populate("assignedTo", "name email role department")
      .populate("assignedBy", "name email role")
      .populate({
        path: "latestSubmission",
        populate: { path: "student", select: "name email role" }
      })
      .sort({ deadline: 1 });

    const taskIds = tasks.map((task) => task._id);
    const submissions = await TaskSubmission.find({ task: { $in: taskIds } })
      .populate("student", "name email role")
      .sort({ submittedAt: -1 });
    const groupedSubmissions = submissions.reduce((acc, submission) => {
      const key = String(submission.task);
      acc[key] = acc[key] || [];
      acc[key].push(submission);
      return acc;
    }, {});
    const tasksWithHistory = tasks.map((task) => {
      const taskObject = task.toObject();
      taskObject.submissions = groupedSubmissions[String(task._id)] || [];
      return taskObject;
    });

    res.json({ tasks: tasksWithHistory });
  } catch (error) {
    next(error);
  }
};

export const updateTask = async (req, res, next) => {
  try {
    const existingTask = await Task.findById(req.params.id);
    if (!existingTask) {
      res.status(404);
      throw new Error("Task not found");
    }

    if (req.user.role === "mentor") {
      const mentor = await Mentor.findOne({ user: req.user._id });
      const isAssigned = mentor?.assignedStudents.map(String).includes(String(existingTask.assignedTo));
      if (!isAssigned) {
        res.status(403);
        throw new Error("You do not have permission to modify this task");
      }
    }

    // If updating a file attachment as well
    const updates = { ...req.body };
    if (req.file) {
      updates.attachments = [`/uploads/work/${req.file.filename}`];
    }

    const task = await Task.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true })
      .populate("assignedTo", "name email role department")
      .populate("assignedBy", "name email role")
      .populate({
        path: "latestSubmission",
        populate: { path: "student", select: "name email role" }
      });

    res.json({ task });
  } catch (error) {
    next(error);
  }
};

export const submitTask = async (req, res, next) => {
  try {
    const task = await Task.findOne({ _id: req.params.id, assignedTo: req.user._id });
    if (!task) {
      res.status(404);
      throw new Error("Task not found");
    }

    const files = [];
    if (req.files?.length) {
      files.push(...req.files.map((file) => `/uploads/work/${file.filename}`));
    } else if (req.file) {
      files.push(`/uploads/work/${req.file.filename}`);
    }

    const submission = await TaskSubmission.create({
      task: task._id,
      student: req.user._id,
      summary: req.body.summary || "",
      fileUrl: files[0] || "",
      files,
      fileName: req.files?.[0]?.originalname || req.file?.originalname || "",
      status: "Submitted"
    });

    task.status = "Under Review";
    task.latestSubmission = submission._id;
    await task.save();

    // Populate and return updated task
    const updatedTask = await Task.findById(task._id)
      .populate("assignedTo", "name email role department")
      .populate("assignedBy", "name email role")
      .populate({
        path: "latestSubmission",
        populate: { path: "student", select: "name email role" }
      });
    const submissions = await TaskSubmission.find({ task: task._id }).populate("student", "name email role").sort({ submittedAt: -1 });
    const taskObject = updatedTask.toObject();
    taskObject.submissions = submissions;

    await Notification.create({
      title: "Task submitted",
      message: `${req.user.name} submitted "${task.title}" for review.`,
      audience: "mentor",
      recipient: task.assignedBy,
      sentBy: req.user._id
    });

    res.json({ task: taskObject, submission });
  } catch (error) {
    next(error);
  }
};

export const startTask = async (req, res, next) => {
  try {
    const task = await Task.findOne({ _id: req.params.id, assignedTo: req.user._id });
    if (!task) {
      res.status(404);
      throw new Error("Task not found");
    }

    if (["Assigned", "Pending"].includes(task.status)) {
      task.status = "In Progress";
      await task.save();
    }

    const updatedTask = await Task.findById(task._id)
      .populate("assignedTo", "name email role department")
      .populate("assignedBy", "name email role")
      .populate({
        path: "latestSubmission",
        populate: { path: "student", select: "name email role" }
      });
    const submissions = await TaskSubmission.find({ task: task._id }).populate("student", "name email role").sort({ submittedAt: -1 });
    const taskObject = updatedTask.toObject();
    taskObject.submissions = submissions;
    res.json({ task: taskObject });
  } catch (error) {
    next(error);
  }
};

export const getTaskSubmissions = async (req, res, next) => {
  try {
    const taskQuery = await scopeForRole(req);
    const tasks = await Task.find(taskQuery).select("_id");
    const taskIds = tasks.map((task) => task._id);
    const submissions = await TaskSubmission.find({ task: { $in: taskIds } })
      .populate("task", "title description deadline priority status comments attachments")
      .populate("student", "name email department")
      .sort({ submittedAt: -1 });
    res.json({ submissions });
  } catch (error) {
    next(error);
  }
};

export const updateTaskSubmission = async (req, res, next) => {
  try {
    const submission = await TaskSubmission.findById(req.params.submissionId).populate("task");
    if (!submission) {
      res.status(404);
      throw new Error("Submission not found");
    }

    if (req.user.role !== "student" || String(submission.student) !== String(req.user._id)) {
      res.status(403);
      throw new Error("You can only edit your own submissions");
    }

    if (submission.status === "Approved") {
      res.status(400);
      throw new Error("Approved submissions cannot be edited");
    }

    const files = [];
    if (req.files?.length) {
      files.push(...req.files.map((file) => `/uploads/work/${file.filename}`));
    } else if (req.file) {
      files.push(`/uploads/work/${req.file.filename}`);
    }

    submission.summary = req.body.summary ?? submission.summary;
    if (files.length) {
      submission.files = files;
      submission.fileUrl = files[0];
      submission.fileName = req.files?.[0]?.originalname || req.file?.originalname || submission.fileName;
    }
    submission.status = "Submitted";
    submission.submittedAt = new Date();
    await submission.save();

    const task = await Task.findById(submission.task._id || submission.task);
    task.status = "Under Review";
    task.latestSubmission = submission._id;
    await task.save();

    res.json({ submission });
  } catch (error) {
    next(error);
  }
};

export const reviewSubmission = async (req, res, next) => {
  try {
    const { status, comments } = req.body;

    if (!["Approved", "Rejected", "Revision Requested", "Under Review"].includes(status)) {
      res.status(400);
      throw new Error("Invalid review status");
    }

    const task = await Task.findById(req.params.id);
    if (!task) {
      res.status(404);
      throw new Error("Task not found");
    }

    if (req.user.role === "mentor") {
      const mentor = await Mentor.findOne({ user: req.user._id });
      const isAssigned = mentor?.assignedStudents.map(String).includes(String(task.assignedTo));
      if (!isAssigned) {
        res.status(403);
        throw new Error("You do not have permission to review this student's task");
      }
    }

    // Find and update the latest submission associated with this task
    if (task.latestSubmission) {
      const submission = await TaskSubmission.findById(task.latestSubmission);
      if (submission) {
        submission.status = status;
        submission.comments = comments || "";
        await submission.save();
      }
    }

    // Update task status and comments
    task.status = status;
    task.comments = comments || "";
    await task.save();

    const updatedTask = await Task.findById(task._id)
      .populate("assignedTo", "name email role department")
      .populate("assignedBy", "name email role")
      .populate({
        path: "latestSubmission",
        populate: { path: "student", select: "name email role" }
      });

    await Notification.create({
      title: `Task ${status.toLowerCase()}`,
      message: comments?.trim()
        ? `Your task "${task.title}" was marked ${status}. Feedback: ${comments.trim()}`
        : `Your task "${task.title}" was marked ${status}.`,
      audience: "student",
      recipient: task.assignedTo,
      sentBy: req.user._id
    });

    res.json({ task: updatedTask });
  } catch (error) {
    next(error);
  }
};

export const taskAnalytics = async (_req, res, next) => {
  try {
    const tasks = await Task.find();
    const completed = tasks.filter((task) => task.status === "Approved").length;
    const pending = tasks.filter((task) => task.status === "Pending").length;
    const submitted = tasks.filter((task) => task.status === "Submitted").length;
    const rejected = tasks.filter((task) => task.status === "Rejected").length;

    res.json({
      total: tasks.length,
      completed,
      pending,
      submitted,
      rejected
    });
  } catch (error) {
    next(error);
  }
};
