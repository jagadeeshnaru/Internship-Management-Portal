import Certificate from "../models/Certificate.js";
import Mentor from "../models/Mentor.js";
import Notification from "../models/Notification.js";
import Student from "../models/Student.js";
import User from "../models/User.js";

export const createCertificate = async (req, res, next) => {
  try {
    const { studentId, studentName, domain, duration, grade, signature, certificateUrl, issueDate, issuedDate } = req.body;
    if (!studentId) {
      res.status(400);
      throw new Error("Student ID is required");
    }

    const studentUser = await User.findById(studentId);
    if (!studentUser) {
      res.status(404);
      throw new Error("Student user not found");
    }

    const certData = {
      studentId,
      studentName: studentName || studentUser.name,
      domain,
      duration,
      grade,
      signature,
      certificateUrl: certificateUrl || "",
      issuedDate: issuedDate || issueDate || new Date(),
      approvedBy: req.user._id
    };
    if (req.file) {
      certData.signatureImage = `/uploads/signatures/${req.file.filename}`;
    }
    const certificate = await Certificate.create(certData);
    if (certificate.studentId) {
      await Notification.create({
        title: "Certificate Generated",
        message: `Your internship certificate has been generated and is ready for approval.`,
        type: "General Announcement",
        audience: "student",
        recipient: certificate.studentId,
        sentBy: req.user._id,
        sentAt: new Date(),
        deliveryStatus: "Sent"
      });
    }
    res.status(201).json({ certificate });
  } catch (error) {
    next(error);
  }
};

export const getCertificates = async (req, res, next) => {
  try {
    let query = {};
    if (req.user.role === "student") {
      query.studentId = req.user._id;
    } else if (req.user.role === "mentor") {
      const mentor = await Mentor.findOne({ user: req.user._id });
      const studentIds = mentor ? mentor.assignedStudents : [];
      query.studentId = { $in: studentIds };
    }

    const certificates = await Certificate.find(query)
      .populate("studentId", "name email")
      .populate("approvedBy", "name email")
      .sort({ createdAt: -1 });
    res.json({ certificates });
  } catch (error) {
    next(error);
  }
};

export const approveCertificate = async (req, res, next) => {
  try {
    const certificate = await Certificate.findByIdAndUpdate(
      req.params.id,
      { status: "issued", certificateUrl: req.body.certificateUrl, issuedDate: new Date(), approvedBy: req.user._id },
      { new: true, runValidators: true }
    );
    if (!certificate) {
      res.status(404);
      throw new Error("Certificate not found");
    }
    if (certificate.studentId) {
      await Notification.create({
        title: "Certificate Issued",
        message: `Congratulations! Your certificate has been approved and issued.`,
        type: "General Announcement",
        audience: "student",
        recipient: certificate.studentId,
        sentBy: req.user._id,
        sentAt: new Date(),
        deliveryStatus: "Sent"
      });
    }
    res.json({ certificate });
  } catch (error) {
    next(error);
  }
};

export const verifyCertificate = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!id.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({ message: "Invalid Certificate ID format" });
    }
    const certificate = await Certificate.findById(id)
      .populate("studentId", "name email department collegeName")
      .populate("approvedBy", "name email");
    if (!certificate) {
      return res.status(404).json({ message: "Certificate not found" });
    }
    const studentProfile = certificate.studentId?._id
      ? await Student.findOne({ user: certificate.studentId._id }).select("rollNumber internId department college")
      : null;
    const certObj = certificate.toObject();
    if (certObj.studentId && typeof certObj.studentId === "object") {
      certObj.studentId = {
        ...certObj.studentId,
        rollNumber: studentProfile?.rollNumber || "",
        internId: studentProfile?.internId || "",
        college: studentProfile?.college || certObj.studentId.collegeName || ""
      };
    }
    res.json({ certificate: certObj });
  } catch (error) {
    next(error);
  }
};
