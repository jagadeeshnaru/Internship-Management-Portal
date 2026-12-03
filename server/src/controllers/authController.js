import User from "../models/User.js";
import Mentor from "../models/Mentor.js";
import Student from "../models/Student.js";
import { generateInternId } from "../utils/generateInternId.js";
import generateToken from "../utils/generateToken.js";

const authResponse = (user) => ({
  user: user.toSafeObject(),
  token: generateToken(user._id, user.role)
});

export const register = async (req, res, next) => {
  try {
    let {
      name,
      email,
      password,
      role = "student",
      phone = "",
      profileImage = "",
      department = "",
      skills = [],
      github = "",
      linkedin = "",
      gender = "",
      collegeName = "",
      rollNumber = "",
      yearOfStudy = "",
      internshipMode = "",
      portfolioUrl = "",
      resumeUrl = "",
      technicalSkills = [],
      softSkills = [],
      customSkills = [],
      cgpa = null,
      projectsCompleted = [],
      emergencyContact = null,
      interestedDomains = []
    } = req.body;
    const normalizedRole = role.toLowerCase();

    if (typeof skills === 'string') {
      try { skills = JSON.parse(skills); } catch (e) { skills = []; }
    }
    if (typeof technicalSkills === 'string') {
      try { technicalSkills = JSON.parse(technicalSkills); } catch (e) { technicalSkills = []; }
    }
    if (typeof softSkills === 'string') {
      try { softSkills = JSON.parse(softSkills); } catch (e) { softSkills = []; }
    }
    if (typeof customSkills === 'string') {
      try { customSkills = JSON.parse(customSkills); } catch (e) { customSkills = []; }
    }
    if (typeof projectsCompleted === 'string') {
      try { projectsCompleted = JSON.parse(projectsCompleted); } catch (e) { projectsCompleted = []; }
    }
    if (typeof emergencyContact === 'string') {
      try { emergencyContact = JSON.parse(emergencyContact); } catch (e) { emergencyContact = null; }
    }
    if (typeof interestedDomains === 'string') {
      try { interestedDomains = JSON.parse(interestedDomains); } catch (e) { interestedDomains = []; }
    }

    if (normalizedRole !== "student") {
      res.status(403);
      throw new Error("Public registration is restricted to student accounts");
    }

    if (!linkedin?.trim()) {
      res.status(400);
      throw new Error("LinkedIn profile link is mandatory");
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });

    if (existingUser) {
      res.status(409);
      throw new Error("Email is already registered");
    }

    let studentResume = {};
    if (req.file) {
      resumeUrl = `/uploads/resumes/${req.file.filename}`;
      studentResume = {
        originalName: req.file.originalname,
        fileName: req.file.filename,
        path: resumeUrl,
        mimetype: req.file.mimetype,
        size: req.file.size,
        uploadedAt: new Date()
      };
    }

    const resolvedSkills = [
      ...technicalSkills,
      ...softSkills,
      ...customSkills
    ];
    const finalSkills = resolvedSkills.length > 0 ? resolvedSkills : (Array.isArray(skills) ? skills : String(skills).split(",").map((item) => item.trim()).filter(Boolean));
    const resolvedDepartment = department || (interestedDomains && interestedDomains.length > 0 ? interestedDomains.join(", ") : "");

    const user = await User.create({
      name,
      email,
      password,
      role: normalizedRole,
      phone,
      profileImage,
      department: resolvedDepartment,
      skills: finalSkills,
      github,
      linkedin,
      gender,
      collegeName,
      yearOfStudy,
      internshipMode,
      portfolioUrl,
      resumeUrl,
      status: normalizedRole === "student" ? "pending" : "approved",
      technicalSkills,
      softSkills,
      customSkills,
      cgpa,
      projectsCompleted,
      emergencyContact,
      interestedDomains
    });

    if (normalizedRole === "student") {
      await Student.create({
        user: user._id,
        name,
        email,
        phone,
        rollNumber,
        internId: await generateInternId("student"),
        department: resolvedDepartment,
        college: collegeName,
        internshipDomain: resolvedDepartment,
        skills: finalSkills,
        technicalSkills,
        softSkills,
        customSkills,
        cgpa,
        projectsCompleted,
        emergencyContact,
        interestedDomains,
        resume: studentResume
      });
    }

    res.status(201).json({
      user: user.toSafeObject(),
      token: null,
      pendingApproval: true,
      message: "Application submitted successfully and is pending review."
    });
  } catch (error) {
    next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password, role } = req.body;
    const user = await User.findOne({ email: email.toLowerCase() }).select("+password");

    if (!user) {
      res.status(404);
      throw new Error("Email not registered");
    }

    if (!(await user.matchPassword(password))) {
      res.status(401);
      throw new Error("Invalid password");
    }

    if (role && user.role !== role.toLowerCase()) {
      res.status(403);
      throw new Error(`This account is not registered as ${role}`);
    }

    if (user.status === "inactive") {
      res.status(403);
      throw new Error("Your account has been deactivated. Please contact your administrator.");
    }

    // Check application status for student
    if (user.role === "student") {
      if (user.status === "pending") {
        res.status(403);
        throw new Error("Your application is pending review. You will receive an email once it is accepted.");
      }
      if (user.status === "rejected") {
        res.status(403);
        throw new Error("Your application was not accepted. Please contact support.");
      }
    }

    res.json(authResponse(user));
  } catch (error) {
    next(error);
  }
};

export const logout = (_req, res) => {
  res.json({ message: "Logged out successfully. Please remove the token on the client." });
};

export const getProfile = (req, res) => {
  res.json({ user: req.user.toSafeObject() });
};

export const updateProfile = async (req, res, next) => {
  try {
    const userRole = req.user.role;
    if (userRole === "mentor") {
      res.status(403);
      throw new Error("Mentor profile details can only be changed by administrators");
    }

    if (userRole === "student") {
      const linkedin = req.body.linkedin !== undefined ? req.body.linkedin : req.user.linkedin;
      if (!linkedin?.trim()) {
        res.status(400);
        throw new Error("LinkedIn profile URL is mandatory");
      }
    }

    const updates = {};
    const studentRestrictedFields = ["name", "phone", "department", "collegeName", "yearOfStudy"];
    const fieldsToProcess = [
      "name", "phone", "profileImage", "department", "github", "linkedin", "collegeName", 
      "yearOfStudy", "portfolioUrl", "resumeUrl", "technicalSkills", "softSkills", 
      "customSkills", "cgpa", "projectsCompleted", "emergencyContact", "interestedDomains"
    ];
    
    fieldsToProcess.forEach((field) => {
      if (req.body[field] !== undefined) {
        if (userRole === "student" && studentRestrictedFields.includes(field)) {
          return;
        }
        updates[field] = req.body[field];
      }
    });

    if (req.body.skills !== undefined) {
      updates.skills = Array.isArray(req.body.skills)
        ? req.body.skills
        : String(req.body.skills).split(",").map((item) => item.trim()).filter(Boolean);
    }

    const user = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true
    });

    if (user.role === "mentor") {
      await Mentor.findOneAndUpdate(
        { user: user._id },
        {
          fullName: user.name,
          email: user.email,
          mobileNumber: user.phone,
          department: user.department,
          domain: user.skills?.join(", ") || ""
        }
      );
    }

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

    res.json({ user: user.toSafeObject() });
  } catch (error) {
    next(error);
  }
};

export const uploadProfilePhoto = async (req, res, next) => {
  try {
    if (req.user.role === "mentor") {
      res.status(403);
      throw new Error("Mentor profile picture can only be changed by administrators");
    }

    if (!req.file) {
      res.status(400);
      throw new Error("Profile photo is required");
    }

    const profileImage = `/uploads/mentors/${req.file.filename}`;
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { profileImage },
      { new: true, runValidators: true }
    );

    res.json({ user: user.toSafeObject() });
  } catch (error) {
    next(error);
  }
};

export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select("+password");

    if (!user || !(await user.matchPassword(currentPassword))) {
      res.status(400);
      throw new Error("Current password is incorrect");
    }

    user.password = newPassword;
    await user.save();
    res.json({ message: "Password changed successfully" });
  } catch (error) {
    next(error);
  }
};

export const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    await User.findOne({ email: email.toLowerCase() });

    res.json({
      message:
        "If that email exists, password reset instructions will be sent by the configured mail service."
    });
  } catch (error) {
    next(error);
  }
};
