import ChatMessage from "../models/ChatMessage.js";
import Internship from "../models/Internship.js";
import Student from "../models/Student.js";
import Mentor from "../models/Mentor.js";
import User from "../models/User.js";

const getMentorAssignedStudentUserIds = async (mentorUserId) => {
  const mentor = await Mentor.findOne({ user: mentorUserId });
  if (!mentor) return [];

  const directIds = mentor.assignedStudents?.map(String) || [];
  const profileIds = await Student.find({ assignedMentor: String(mentor._id) }).distinct("user");
  const internshipStudentProfiles = await Internship.find({ mentor: mentorUserId }).distinct("student");
  const internshipUserIds = internshipStudentProfiles.length
    ? await Student.find({ _id: { $in: internshipStudentProfiles } }).distinct("user")
    : [];

  return [...new Set([...directIds, ...profileIds.map(String), ...internshipUserIds.map(String)])];
};

export const getChatConversation = async (req, res, next) => {
  try {
    const internshipId = req.query.internshipId;
    const studentId = req.query.studentId; // This acts as the peerId
    
    const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);

    // 1. If internshipId is provided
    if (internshipId) {
      const internship = await Internship.findById(internshipId)
        .populate({ path: "mentor", select: "_id name email role" })
        .populate({ path: "student", populate: { path: "user", select: "_id name email" } });

      if (!internship) {
        res.status(404);
        throw new Error("Internship not found");
      }

      const studentUserId = internship.student?.user?._id || internship.student?.user;
      const mentorUserId = internship.mentor?._id || internship.mentor;

      // Authorize
      if (req.user.role === "student") {
        if (String(studentUserId) !== String(req.user._id)) {
          res.status(403);
          throw new Error("You are not authorized to view this conversation.");
        }
      } else if (req.user.role === "mentor") {
        if (String(mentorUserId) !== String(req.user._id)) {
          res.status(403);
          throw new Error("You are not authorized to view this conversation.");
        }
      }

      const messages = await ChatMessage.find({
        internship: internship._id,
        createdAt: { $gte: threeDaysAgo }
      })
        .populate("sender", "name role")
        .populate("recipient", "name role")
        .sort("createdAt");

      return res.json({
        messages,
        internship: internship._id,
        studentUserId,
        mentorUserId,
        student: internship.student,
        mentor: internship.mentor
      });
    }

    // 2. If studentId (peerId) is provided
    if (!studentId) {
      res.status(400);
      throw new Error("studentId or internshipId is required to load the chat.");
    }

    // Authorize peer interaction based on roles
    if (req.user.role === "student") {
      // Students can only chat with their assigned mentor
      const studentProfile = await Student.findOne({ user: req.user._id });
      const internship = studentProfile ? await Internship.findOne({ student: studentProfile._id }).sort({ startDate: -1 }) : null;
      const mentorUserId = internship?.mentor;

      if (!mentorUserId || String(studentId) !== String(mentorUserId)) {
        res.status(403);
        throw new Error("Students can only chat with their assigned mentor.");
      }
    } else if (req.user.role === "mentor") {
      // Mentors can chat with assigned students or admins
      const peerUser = await User.findById(studentId);
      if (!peerUser) {
        res.status(404);
        throw new Error("Peer user not found.");
      }

      const isPeerAdmin = ["admin", "company-admin"].includes(peerUser.role);
      const assignedIds = await getMentorAssignedStudentUserIds(req.user._id);
      const isPeerAssignedStudent = assignedIds.includes(String(studentId));

      if (!isPeerAdmin && !isPeerAssignedStudent) {
        res.status(403);
        throw new Error("Mentors can only chat with assigned students or admins.");
      }
    } else if (["admin", "company-admin"].includes(req.user.role)) {
      // Admins can chat with mentors
      const peerUser = await User.findById(studentId);
      if (!peerUser) {
        res.status(404);
        throw new Error("Peer user not found.");
      }
      
      if (peerUser.role !== "mentor") {
        res.status(403);
        throw new Error("Admins can only chat with mentors.");
      }
    }

    const messages = await ChatMessage.find({
      $or: [
        { sender: req.user._id, recipient: studentId },
        { sender: studentId, recipient: req.user._id }
      ],
      createdAt: { $gte: threeDaysAgo }
    })
      .populate("sender", "name role")
      .populate("recipient", "name role")
      .sort("createdAt");

    res.json({ messages, studentId });
  } catch (error) {
    next(error);
  }
};

export const sendChatMessage = async (req, res, next) => {
  try {
    const { internshipId, studentId, recipientId, message } = req.body;
    const text = String(message || "").trim();
    if (!text) {
      res.status(400);
      throw new Error("Message text is required.");
    }

    let recipient = recipientId || studentId;
    let internship = null;

    if (internshipId) {
      internship = await Internship.findById(internshipId)
        .populate({ path: "mentor", select: "_id name email role" })
        .populate({ path: "student", populate: { path: "user", select: "_id name email" } });

      if (!internship) {
        res.status(404);
        throw new Error("Internship not found");
      }

      const studentUserId = internship.student?.user?._id || internship.student?.user;
      const mentorUserId = internship.mentor?._id || internship.mentor;

      if (req.user.role === "student") {
        recipient = mentorUserId;
      } else if (req.user.role === "mentor") {
        recipient = studentUserId;
      } else if (["admin", "company-admin"].includes(req.user.role)) {
        recipient = recipientId;
      }
    }

    if (!recipient) {
      res.status(400);
      throw new Error("Recipient must be specified.");
    }

    if (String(recipient) === String(req.user._id)) {
      res.status(400);
      throw new Error("Cannot send a chat message to yourself.");
    }

    // Authorize recipient
    if (req.user.role === "student") {
      const studentProfile = await Student.findOne({ user: req.user._id });
      const currentInternship = studentProfile ? await Internship.findOne({ student: studentProfile._id }).sort({ startDate: -1 }) : null;
      const mentorUserId = currentInternship?.mentor;

      if (!mentorUserId || String(recipient) !== String(mentorUserId)) {
        res.status(403);
        throw new Error("Students can only chat with their assigned mentor.");
      }
    } else if (req.user.role === "mentor") {
      const peerUser = await User.findById(recipient);
      if (!peerUser) {
        res.status(404);
        throw new Error("Recipient user not found.");
      }

      const isPeerAdmin = ["admin", "company-admin"].includes(peerUser.role);
      const assignedIds = await getMentorAssignedStudentUserIds(req.user._id);
      const isPeerAssignedStudent = assignedIds.includes(String(recipient));

      if (!isPeerAdmin && !isPeerAssignedStudent) {
        res.status(403);
        throw new Error("Mentors can only send messages to assigned students or admins.");
      }
    } else if (["admin", "company-admin"].includes(req.user.role)) {
      const peerUser = await User.findById(recipient);
      if (!peerUser) {
        res.status(404);
        throw new Error("Recipient user not found.");
      }

      if (peerUser.role !== "mentor") {
        res.status(403);
        throw new Error("Admins can only chat with mentors.");
      }
    }

    const chatMessage = await ChatMessage.create({
      internship: internship?._id,
      sender: req.user._id,
      recipient,
      message: text
    });

    await chatMessage.populate("sender", "name role");
    await chatMessage.populate("recipient", "name role");

    res.status(201).json({ chatMessage });
  } catch (error) {
    next(error);
  }
};
