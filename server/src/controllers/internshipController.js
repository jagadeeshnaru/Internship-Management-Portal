import Internship from "../models/Internship.js";
import Student from "../models/Student.js";
import User from "../models/User.js";
import Certificate from "../models/Certificate.js";
import Notification from "../models/Notification.js";

const allowedUpdates = ["student", "mentor", "company", "domain", "duration", "status", "startDate", "endDate", "notes"];

const completeInternshipRecord = async ({ internship, req, res, remarks = "", evaluation = "" }) => {
  const completedAt = new Date();
  const mentorRemarks = remarks?.trim() || "Internship completed successfully.";
  const evaluationGrade = evaluation?.trim() || "A";

  internship.status = "completed";
  internship.mentorRemarks = mentorRemarks;
  internship.evaluationGrade = evaluationGrade;
  internship.completedAt = completedAt;
  internship.completedBy = req.user._id;
  internship.completedByRole = req.user.role;
  await internship.save();

  const studentProfile = await Student.findById(internship.student).populate("user", "name email role");
  if (!studentProfile) {
    res.status(404);
    throw new Error("Student profile not found");
  }

  const studentUserId = studentProfile.user?._id || studentProfile.user;
  let certificate = await Certificate.findOne({ studentId: studentUserId });
  if (!certificate) {
    certificate = await Certificate.create({
      studentId: studentUserId,
      studentName: studentProfile.name || studentProfile.user?.name,
      domain: internship.domain,
      duration: internship.duration,
      grade: evaluationGrade,
      signature: req.user.name || "Authorized Coordinator",
      certificateUrl: "",
      status: "issued",
      approvedBy: req.user._id,
      issuedDate: completedAt
    });
  } else {
    certificate.status = "issued";
    certificate.grade = evaluationGrade;
    certificate.approvedBy = req.user._id;
    certificate.issuedDate = completedAt;
    await certificate.save();
  }

  await Notification.create({
    title: "Internship Completed & Certificate Unlocked",
    message: "Congratulations! Your internship has been marked as Completed. Your certificate is now unlocked and available in the Document Vault.",
    type: "Internship Completed",
    audience: "student",
    recipient: studentUserId,
    sentBy: req.user._id,
    sentAt: completedAt,
    deliveryStatus: "Sent",
    relatedEntity: { type: "internship", id: internship._id },
    metadata: {
      internshipId: internship._id,
      internshipStatus: "Completed",
      certificateStatus: "Unlocked",
      certificateId: certificate._id,
      certificateUrl: certificate.certificateUrl,
      studentName: studentProfile.name || studentProfile.user?.name,
      company: internship.company,
      domain: internship.domain,
      duration: internship.duration,
      startDate: internship.startDate,
      endDate: internship.endDate,
      completedAt,
      completedBy: req.user.name,
      completedByRole: req.user.role,
      mentorRemarks,
      evaluation: evaluationGrade,
      progress: {
        internshipStatusCompleted: 100
      }
    }
  });

  return { internship, certificate };
};

const assertCanCompleteInternship = (req, res, internship) => {
  const isAdmin = ["admin", "company-admin"].includes(req.user.role);
  if (isAdmin) return;
  if (req.user.role !== "mentor" || !internship.mentor || String(internship.mentor) !== String(req.user._id)) {
    res.status(403);
    throw new Error("You are not assigned to approve completion of this internship.");
  }
};

export const assignInternship = async (req, res, next) => {
  try {
    let studentId = req.body.student || req.body.studentId;
    
    if (!studentId) {
      res.status(400);
      throw new Error("Student ID is required");
    }

    // Check if the provided student ID belongs to a User, then map to Student profile
    const userDoc = await User.findById(studentId);
    if (userDoc) {
      let studentDoc = await Student.findOne({ user: studentId });
      if (!studentDoc) {
        studentDoc = await Student.create({
          user: userDoc._id,
          name: userDoc.name,
          email: userDoc.email,
          phone: userDoc.phone || "",
          college: userDoc.collegeName || "",
          department: userDoc.department || ""
        });
      }
      studentId = studentDoc._id;
    }

    const internship = await Internship.create({
      student: studentId,
      mentor: req.body.mentor || undefined,
      company: req.body.company,
      domain: req.body.domain,
      duration: req.body.duration,
      status: req.body.status || "active",
      startDate: req.body.startDate,
      endDate: req.body.endDate,
      notes: req.body.notes || req.body.description || ""
    });

    await internship.populate([
      { path: "student", select: "name email college branch" },
      { path: "mentor", select: "name email" }
    ]);

    res.status(201).json({ 
      success: true, 
      message: "Internship assigned successfully", 
      internship 
    });
  } catch (error) {
    next(error);
  }
};

export const getInternships = async (_req, res, next) => {
  try {
    const internships = await Internship.find()
      .populate("student", "name email college branch")
      .populate("mentor", "name email")
      .populate("completedBy", "name email role")
      .sort({ createdAt: -1 });

    res.json({ internships });
  } catch (error) {
    next(error);
  }
};

export const updateInternship = async (req, res, next) => {
  try {
    const updates = {};
    allowedUpdates.forEach((field) => {
      // support notes/description interchangeable mapping
      if (field === "notes" && req.body.description !== undefined) {
        updates.notes = req.body.description;
      }
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    // Handle student mapping if modified
    if (updates.student) {
      const userDoc = await User.findById(updates.student);
      if (userDoc) {
        let studentDoc = await Student.findOne({ user: updates.student });
        if (!studentDoc) {
          studentDoc = await Student.create({
            user: userDoc._id,
            name: userDoc.name,
            email: userDoc.email,
            phone: userDoc.phone || "",
            college: userDoc.collegeName || "",
            department: userDoc.department || ""
          });
        }
        updates.student = studentDoc._id;
      }
    }

    const internship = await Internship.findById(req.params.id || req.body.id);
    if (!internship) {
      res.status(404);
      throw new Error("Internship not found");
    }

    if (updates.status === "completed") {
      assertCanCompleteInternship(req, res, internship);
      await completeInternshipRecord({
        internship,
        req,
        res,
        remarks: req.body.remarks || req.body.mentorRemarks,
        evaluation: req.body.evaluation || req.body.evaluationGrade
      });
      delete updates.status;
    }

    Object.assign(internship, updates);
    await internship.save();
    await internship.populate("student", "name email college branch");
    await internship.populate("mentor", "name email");
    await internship.populate("completedBy", "name email role");

    res.json({ success: true, message: "Internship updated successfully", internship });
  } catch (error) {
    next(error);
  }
};

export const deleteInternship = async (req, res, next) => {
  try {
    const internship = await Internship.findByIdAndDelete(req.params.id);
    if (!internship) {
      res.status(404);
      throw new Error("Internship assignment not found");
    }
    res.json({ success: true, message: "Internship assignment deleted successfully" });
  } catch (error) {
    next(error);
  }
};

export const completeInternship = async (req, res, next) => {
  try {
    const internshipId = req.params.id || req.body.id;
    const internship = await Internship.findById(internshipId);
    if (!internship) {
      res.status(404);
      throw new Error("Internship not found");
    }

    assertCanCompleteInternship(req, res, internship);

    const { remarks, evaluation } = req.body;

    if (req.user.role === "mentor") {
      internship.status = "pending-completion";
      internship.mentorRemarks = remarks?.trim() || "Internship completed successfully.";
      internship.evaluationGrade = evaluation?.trim() || "A";
      internship.completedBy = req.user._id;
      internship.completedByRole = req.user.role;
      await internship.save();

      await Notification.create({
        title: "Completion Request Submitted",
        message: `${req.user.name} (Mentor) requested completion approval for student.`,
        type: "General Announcement",
        audience: "admin",
        sentBy: req.user._id,
        sentAt: new Date(),
        deliveryStatus: "Sent"
      });

      await internship.populate("student", "name email college branch user");
      await internship.populate("mentor", "name email");
      await internship.populate("completedBy", "name email role");

      return res.json({
        success: true,
        message: "Internship completion request submitted for admin approval.",
        internship
      });
    }

    const { certificate } = await completeInternshipRecord({ internship, req, res, remarks, evaluation });
    await internship.populate("student", "name email college branch user");
    await internship.populate("mentor", "name email");
    await internship.populate("completedBy", "name email role");

    res.json({
      success: true,
      message: "Internship successfully completed and certificate issued.",
      internship,
      certificate
    });
  } catch (error) {
    next(error);
  }
};
