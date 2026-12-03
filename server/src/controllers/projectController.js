import Project from "../models/Project.js";
import Student from "../models/Student.js";
import Order from "../models/Order.js";
import Payment from "../models/Payment.js";
import PaymentAttempt from "../models/PaymentAttempt.js";
import getRazorpayInstance from "../utils/razorpay.js";
import crypto from "crypto";
import mongoose from "mongoose";

const isSimulationAllowed = () =>
  process.env.NODE_ENV !== "production" && process.env.ALLOW_PAYMENT_SIMULATION === "true";

const hasRazorpayKeys = () =>
  Boolean(process.env.RAZORPAY_KEY_ID?.trim() && process.env.RAZORPAY_KEY_SECRET?.trim());

export const getProjects = async (req, res, next) => {
  try {
    const projects = await Project.find().sort({ createdAt: -1 });
    const projectsWithCount = await Promise.all(
      projects.map(async (project) => {
        const selectedCount = await Student.countDocuments({ project: project._id });
        return {
          ...project.toObject(),
          selectedCount
        };
      })
    );
    res.json({ projects: projectsWithCount });
  } catch (error) {
    next(error);
  }
};

export const createProject = async (req, res, next) => {
  try {
    const { title, description, maxMembers, domain, price, duration, technologies } = req.body;
    if (!title || !description) {
      res.status(400);
      throw new Error("Title and description are required.");
    }

    let image = "";
    if (req.file) {
      image = `/uploads/projects/${req.file.filename}`;
    }

    // Parse technologies — may arrive as JSON string or comma-separated text
    let techList = [];
    if (technologies) {
      try { techList = JSON.parse(technologies); } catch { techList = String(technologies).split(",").map(t => t.trim()).filter(Boolean); }
    }

    const project = await Project.create({
      title,
      description,
      maxMembers: maxMembers !== undefined ? Number(maxMembers) : 12,
      domain: domain || "General",
      price: price !== undefined ? Number(price) : 0,
      image,
      duration: duration || "",
      technologies: techList
    });
    
    res.status(201).json({ project: { ...project.toObject(), selectedCount: 0 } });
  } catch (error) {
    next(error);
  }
};

export const updateProject = async (req, res, next) => {
  try {
    const { title, description, maxMembers, domain, price, duration, technologies } = req.body;
    const project = await Project.findById(req.params.id);
    if (!project) {
      res.status(404);
      throw new Error("Project not found.");
    }
    if (title !== undefined) project.title = title;
    if (description !== undefined) project.description = description;
    if (maxMembers !== undefined) project.maxMembers = Number(maxMembers);
    if (domain !== undefined) project.domain = domain;
    if (price !== undefined) project.price = Number(price);
    if (duration !== undefined) project.duration = duration;
    if (technologies !== undefined) {
      try { project.technologies = JSON.parse(technologies); } catch { project.technologies = String(technologies).split(",").map(t => t.trim()).filter(Boolean); }
    }

    if (req.file) {
      project.image = `/uploads/projects/${req.file.filename}`;
    } else if (req.body.image === "") {
      project.image = "";
    }

    await project.save();
    
    const selectedCount = await Student.countDocuments({ project: project._id });
    res.json({
      project: {
        ...project.toObject(),
        selectedCount
      }
    });
  } catch (error) {
    next(error);
  }
};

export const deleteProject = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      res.status(404);
      throw new Error("Project not found.");
    }
    // Set any student who selected this project back to no project
    await Student.updateMany({ project: project._id }, { $unset: { project: "" } });
    await Project.findByIdAndDelete(project._id);
    res.json({ message: "Project deleted successfully." });
  } catch (error) {
    next(error);
  }
};

export const selectProject = async (req, res, next) => {
  try {
    const projectId = req.params.id;
    const project = await Project.findById(projectId);
    if (!project) {
      res.status(404);
      throw new Error("Project not found.");
    }

    if (project.price && project.price > 0) {
      res.status(400);
      throw new Error("This project requires payment. Please complete the purchase flow.");
    }
    
    const student = await Student.findOne({ user: req.user._id });
    if (!student) {
      res.status(404);
      throw new Error("Student profile not found.");
    }

    // If student already has this project, return success
    if (student.project && String(student.project) === String(projectId)) {
      return res.json({ student });
    }

    // Check if project is full
    const selectedCount = await Student.countDocuments({ project: projectId });
    if (selectedCount >= project.maxMembers) {
      res.status(400);
      throw new Error("This project has reached its maximum member limit.");
    }

    student.project = projectId;
    student.paymentStatus = "paid";
    student.transactionId = "";
    await student.save();
    
    res.json({ student });
  } catch (error) {
    next(error);
  }
};

export const deselectProject = async (req, res, next) => {
  try {
    const student = await Student.findOne({ user: req.user._id }).populate("project");
    if (!student) {
      res.status(404);
      throw new Error("Student profile not found.");
    }

    if (student.project && student.project.price && student.project.price > 0) {
      res.status(400);
      throw new Error("You cannot deselect a project you have already paid for.");
    }

    student.project = undefined;
    student.paymentStatus = "none";
    student.transactionId = "";
    await student.save();
    res.json({ student });
  } catch (error) {
    next(error);
  }
};

export const getProjectStudents = async (req, res, next) => {
  try {
    const projectId = req.params.id;
    const students = await Student.find({ project: projectId }).populate("user", "name email status approvedDate");
    res.json({ students });
  } catch (error) {
    next(error);
  }
};

export const addStudentToProject = async (req, res, next) => {
  try {
    const projectId = req.params.id;
    const { studentId } = req.body;

    const project = await Project.findById(projectId);
    if (!project) {
      res.status(404);
      throw new Error("Project not found.");
    }

    // Check slot availability
    const selectedCount = await Student.countDocuments({ project: projectId });
    if (selectedCount >= project.maxMembers) {
      res.status(400);
      throw new Error("This project has reached its maximum member limit.");
    }

    const student = await Student.findById(studentId);
    if (!student) {
      res.status(404);
      throw new Error("Student not found.");
    }

    student.project = projectId;
    student.paymentStatus = (project.price && project.price > 0) ? "unpaid" : "paid";
    student.transactionId = "";
    await student.save();

    res.json({ message: "Student added to project successfully.", student });
  } catch (error) {
    next(error);
  }
};

export const removeStudentFromProject = async (req, res, next) => {
  try {
    const projectId = req.params.id;
    const { studentId } = req.body;

    const student = await Student.findOne({ _id: studentId, project: projectId });
    if (!student) {
      res.status(404);
      throw new Error("Student is not assigned to this project.");
    }

    student.project = undefined;
    student.paymentStatus = "none";
    student.transactionId = "";
    await student.save();

    res.json({ message: "Student removed from project successfully.", student });
  } catch (error) {
    next(error);
  }
};

export const createProjectOrder = async (req, res, next) => {
  try {
    const { projectId } = req.body;
    if (!projectId) { res.status(400); throw new Error("Project ID is required."); }

    const project = await Project.findById(projectId);
    if (!project) { res.status(404); throw new Error("Project not found."); }
    if (!project.price || project.price <= 0) {
      res.status(400);
      throw new Error("Free projects do not require a payment order.");
    }

    // Check slot availability
    const selectedCount = await Student.countDocuments({ project: projectId });
    if (selectedCount >= project.maxMembers) {
      res.status(400); throw new Error("This project has reached its maximum member limit.");
    }

    // Check if student already purchased
    const existingPayment = await Payment.findOne({ userId: req.user._id, projectId, status: "success" });
    if (existingPayment) { res.status(400); throw new Error("You have already purchased this project."); }

    // Create Razorpay Order
    const razorpayOrder = await getRazorpayInstance().orders.create({
      amount: project.price * 100,
      currency: "INR",
      receipt: `receipt_order_${Date.now()}`
    });

    await Order.create({
      userId: req.user._id,
      projectId: project._id,
      razorpayOrderId: razorpayOrder.id,
      amount: project.price,
      currency: "INR",
      status: "pending"
    });

    // Mark student's pending application
    const student = await Student.findOne({ user: req.user._id });
    if (student) {
      student.pendingProject = projectId;
      student.applicationStatus = "pending_payment";
      await student.save();
    }

    // Log payment attempt
    await PaymentAttempt.create({
      userId: req.user._id,
      projectId,
      orderId: razorpayOrder.id,
      amount: project.price,
      status: "initiated"
    });

    res.status(201).json({
      success: true,
      orderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: "INR"
    });
  } catch (error) {
    next(error);
  }
};

export const getRazorpayKey = async (req, res, next) => {
  try {
    const keyId = process.env.RAZORPAY_KEY_ID?.trim();
    if (!keyId) {
      res.status(503);
      throw new Error("Razorpay is not configured on the server.");
    }
    res.json({
      success: true,
      keyId
    });
  } catch (error) {
    next(error);
  }
};

export const verifyProjectPayment = async (req, res, next) => {
  try {
    const { projectId, userId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    // 1. Validation for missing request fields
    if (!projectId || !userId || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      res.status(400);
      throw new Error("Missing required payment details. All fields (projectId, userId, razorpay_order_id, razorpay_payment_id, razorpay_signature) are required.");
    }

    // Validate MongoDB ObjectId formats
    if (!mongoose.Types.ObjectId.isValid(projectId)) {
      res.status(400);
      throw new Error("Invalid projectId format.");
    }
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      res.status(400);
      throw new Error("Invalid userId format.");
    }

    // Check if user is authenticated (req.user is defined)
    if (!req.user) {
      res.status(401);
      throw new Error("Authentication failed. req.user is undefined.");
    }

    // Verify userId matches req.user._id (authenticated user)
    if (userId !== req.user._id.toString()) {
      res.status(403);
      throw new Error("User ID mismatch. Payment can only be verified for the authenticated user.");
    }

    // 2. Check for duplicate payments in database (prevent unique constraint violation 500 error)
    const existingPayment = await Payment.findOne({ razorpayPaymentId: razorpay_payment_id });
    if (existingPayment) {
      res.status(409); // 409 Conflict
      throw new Error("This payment has already been verified and processed.");
    }

    // 3. Verify local Order ownership before accepting signature
    const order = await Order.findOne({ razorpayOrderId: razorpay_order_id });
    if (!order) {
      res.status(404);
      throw new Error("Order not found in database. Unable to verify payment.");
    }
    if (String(order.userId) !== String(req.user._id) || String(order.projectId) !== String(projectId)) {
      res.status(403);
      throw new Error("Order ownership mismatch. Unable to verify payment.");
    }

    // 4. Verify Razorpay Signature
    const secret = process.env.RAZORPAY_KEY_SECRET?.trim();
    if (!secret) {
      res.status(503);
      throw new Error("Razorpay secret is not configured on the server.");
    }
    const shasum = crypto.createHmac("sha256", secret);
    shasum.update(`${razorpay_order_id}|${razorpay_payment_id}`);
    const digest = shasum.digest("hex");

    if (digest !== razorpay_signature) {
      // Mark local order as failed
      await Order.findOneAndUpdate({ razorpayOrderId: razorpay_order_id }, { status: "failed" });
      res.status(400);
      throw new Error("Payment signature verification failed. Invalid transaction signature.");
    }

    // 5. Fetch Razorpay Payment Info (Method & Actual Paid Amount)
    let paymentMethod = "upi";
    let paidAmount = 0;
    const paymentInfo = await getRazorpayInstance().payments.fetch(razorpay_payment_id);
    if (paymentInfo.order_id && paymentInfo.order_id !== razorpay_order_id) {
      res.status(400);
      throw new Error("Payment does not belong to the specified order.");
    }
    if (paymentInfo.status && !["captured", "authorized"].includes(paymentInfo.status)) {
      res.status(400);
      throw new Error(`Payment is not completed (status: ${paymentInfo.status}).`);
    }
    paymentMethod = paymentInfo.method || "upi";
    paidAmount = paymentInfo.amount ? paymentInfo.amount / 100 : 0;

    const finalAmount = order.amount || paidAmount || 0;

    // 6. Check Project availability & Slot limits
    const project = await Project.findById(projectId);
    if (!project) {
      res.status(404);
      throw new Error("Associated project not found.");
    }

    const selectedCount = await Student.countDocuments({ project: projectId });
    if (selectedCount >= project.maxMembers) {
      res.status(400);
      throw new Error("This project has reached its maximum member limit.");
    }

    // 7. Update order status to success
    order.status = "success";
    await order.save();

    // 8. Save Transaction details to Payments collection
    const payment = await Payment.create({
      userId: req.user._id,
      projectId: projectId,
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
      paymentMethod: paymentMethod,
      amount: finalAmount,
      status: "success",
      paymentDate: new Date()
    });

    // 9. Update Student project association and payment status
    const student = await Student.findOne({ user: req.user._id });
    if (!student) { res.status(404); throw new Error("Student profile not found."); }

    student.project = projectId;
    student.pendingProject = null;
    student.paymentStatus = "paid";
    student.applicationStatus = "active";
    student.transactionId = razorpay_payment_id;
    await student.save();

    // Update PaymentAttempt status to success
    await PaymentAttempt.findOneAndUpdate(
      { userId: req.user._id, projectId, orderId: razorpay_order_id },
      { status: "success", razorpayPaymentId: razorpay_payment_id, paymentMethod },
      { sort: { attemptedAt: -1 } }
    );

    // 10. Send successful API response
    return res.status(200).json({
      success: true,
      message: "Payment verified and project assigned successfully.",
      payment
    });
  } catch (error) {
    console.error("[Payment Verification] ERROR occurred:", error.message, error.stack);
    
    // Catch MongoDB duplicate key error (E11000)
    if (error.code === 11000 || error.message?.includes("E11000")) {
      return res.status(409).json({
        success: false,
        message: "Duplicate key error: A payment record with this transaction/payment ID already exists.",
        error: error.message
      });
    }

    return res.status(res.statusCode !== 200 ? res.statusCode : 500).json({
      success: false,
      message: error.message,
      stack: process.env.NODE_ENV === "development" ? error.stack : undefined
    });
  }
};

export const createProjectQRCode = async (req, res, next) => {
  try {
    const { projectId } = req.body;
    if (!projectId) { res.status(400); throw new Error("Project ID is required."); }

    const project = await Project.findById(projectId);
    if (!project) { res.status(404); throw new Error("Project not found."); }
    if (!project.price || project.price <= 0) {
      res.status(400);
      throw new Error("Free projects do not require a payment order.");
    }

    // Check slot availability
    const selectedCount = await Student.countDocuments({ project: projectId });
    if (selectedCount >= project.maxMembers) {
      res.status(400); throw new Error("This project has reached its maximum member limit.");
    }

    // Check if student already purchased
    const existingPayment = await Payment.findOne({ userId: req.user._id, projectId, status: "success" });
    if (existingPayment) { res.status(400); throw new Error("You have already purchased this project."); }

    // Create a Razorpay Order first (needed for QR), or a local simulated order in dev simulation mode
    let razorpayOrder;
    if (hasRazorpayKeys()) {
      razorpayOrder = await getRazorpayInstance().orders.create({
        amount: project.price * 100,
        currency: "INR",
        receipt: `qr_receipt_${Date.now()}`
      });
    } else if (isSimulationAllowed()) {
      razorpayOrder = {
        id: `order_sim_${crypto.randomBytes(6).toString("hex")}`,
        amount: project.price * 100
      };
    } else {
      res.status(503);
      throw new Error("Razorpay credentials are not configured on the server.");
    }

    await Order.create({
      userId: req.user._id,
      projectId: project._id,
      razorpayOrderId: razorpayOrder.id,
      amount: project.price,
      currency: "INR",
      status: "pending"
    });

    // Mark student's pending application
    const student = await Student.findOne({ user: req.user._id });
    if (student) {
      student.pendingProject = projectId;
      student.applicationStatus = "pending_payment";
      await student.save();
    }

    // Log payment attempt
    await PaymentAttempt.create({
      userId: req.user._id,
      projectId,
      orderId: razorpayOrder.id,
      amount: project.price,
      status: "initiated"
    });

    // Create Razorpay QR Code linked to this order
    const closeBy = Math.floor(Date.now() / 1000) + 10 * 60; // 10 min from now
    let qrId = "";
    let imageUrl = "";

    const buildFallbackQR = () => {
      const upiId = process.env.MERCHANT_UPI_ID || "mindmergesofttech@okaxis";
      const merchantName = "MindMerge SoftTech";
      const upiURI = `upi://pay?pa=${upiId}&pn=${encodeURIComponent(merchantName)}&am=${project.price}&cu=INR&tn=${encodeURIComponent(`Enrollment for ${project.title}`)}`;
      qrId = `qr_sim_${crypto.randomBytes(5).toString("hex").toUpperCase()}`;
      imageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(upiURI)}`;
    };

    if (hasRazorpayKeys()) {
      try {
        const qr = await getRazorpayInstance().qrCode.create({
          type: "upi_qr",
          name: project.title.substring(0, 32),
          usage: "single_use",
          fixed_amount: true,
          payment_amount: project.price * 100,
          description: `Enrollment fee for ${project.title}`.substring(0, 64),
          close_by: closeBy
        });
        qrId = qr.id;
        imageUrl = qr.image_url;
      } catch (qrError) {
        console.warn("Razorpay QR creation failed, using fallback UPI QR generation:", qrError.message);
        buildFallbackQR();
      }
    } else {
      buildFallbackQR();
    }

    res.status(201).json({
      success: true,
      qrId,
      imageUrl,
      orderId: razorpayOrder.id,
      closeBy
    });
  } catch (error) {
    next(error);
  }
};

export const simulateQRPayment = async (req, res, next) => {
  try {
    if (!isSimulationAllowed()) {
      res.status(403);
      throw new Error("QR payment simulation is disabled in this environment.");
    }

    const { orderId, projectId } = req.body;
    if (!orderId || !projectId) {
      res.status(400); throw new Error("orderId and projectId are required.");
    }

    const order = await Order.findOne({ razorpayOrderId: orderId });
    if (!order) {
      res.status(404); throw new Error("Order not found.");
    }
    if (String(order.userId) !== String(req.user._id) || String(order.projectId) !== String(projectId)) {
      res.status(403); throw new Error("Order ownership mismatch.");
    }
    if (order.status === "success") {
      res.status(409); throw new Error("Order has already been paid.");
    }

    const project = await Project.findById(projectId);
    if (!project) {
      res.status(404); throw new Error("Project not found.");
    }
    const selectedCount = await Student.countDocuments({ project: projectId });
    if (selectedCount >= project.maxMembers) {
      res.status(400); throw new Error("This project has reached its maximum member limit.");
    }

    // Mark order as success
    order.status = "success";
    await order.save();

    // Create payment record
    const fakePaymentId = `pay_sim_${Math.random().toString(36).substring(2, 11).toUpperCase()}`;
    const payment = await Payment.create({
      userId: req.user._id,
      projectId,
      razorpayOrderId: orderId,
      razorpayPaymentId: fakePaymentId,
      razorpaySignature: "simulated_signature",
      paymentMethod: "upi",
      amount: order.amount || project.price,
      status: "success",
      paymentDate: new Date()
    });

    // Update Student
    const student = await Student.findOne({ user: req.user._id });
    if (student) {
      student.project = projectId;
      student.pendingProject = null;
      student.paymentStatus = "paid";
      student.applicationStatus = "active";
      student.transactionId = fakePaymentId;
      await student.save();
    }

    // Update PaymentAttempt
    await PaymentAttempt.findOneAndUpdate(
      { userId: req.user._id, projectId, orderId },
      { status: "success", razorpayPaymentId: fakePaymentId, paymentMethod: "upi" },
      { sort: { attemptedAt: -1 } }
    );

    res.status(200).json({
      success: true,
      message: "Payment simulated successfully.",
      paymentId: fakePaymentId
    });
  } catch (error) {
    next(error);
  }
};

export const checkOrderStatus = async (req, res, next) => {
  try {
    const { orderId, projectId, userId } = req.body;
    if (!orderId || !projectId || !userId) {
      res.status(400); throw new Error("orderId, projectId and userId are required.");
    }
    if (String(userId) !== String(req.user._id)) {
      res.status(403); throw new Error("User ID mismatch.");
    }

    // Check if order is already marked success in local database (e.g. simulated or webhook processed)
    const existingOrder = await Order.findOne({
      razorpayOrderId: orderId,
      userId: req.user._id,
      projectId,
      status: "success"
    });
    if (existingOrder) {
      const pmt = await Payment.findOne({ razorpayOrderId: orderId, status: "success" });
      return res.json({ success: true, paid: true, paymentId: pmt?.razorpayPaymentId || "simulated" });
    }

    // Fetch order payments from Razorpay when configured and not a simulated order
    let captured = null;
    if (hasRazorpayKeys() && !String(orderId).startsWith("order_sim_")) {
      try {
        const payments = await getRazorpayInstance().orders.fetchPayments(orderId);
        captured = payments?.items?.find(p => p.status === "captured");
      } catch (err) {
        console.warn("Razorpay order payments fetch failed (normal for simulated orders):", err.message);
      }
    }

    if (!captured) {
      return res.json({ success: true, paid: false });
    }

    // Check for duplicate payment record
    const existingPayment = await Payment.findOne({ razorpayPaymentId: captured.id });
    if (existingPayment) {
      return res.json({ success: true, paid: true, paymentId: captured.id });
    }

    // Validate project and slot availability
    const project = await Project.findById(projectId);
    if (!project) { res.status(404); throw new Error("Project not found."); }

    const selectedCount = await Student.countDocuments({ project: projectId });
    if (selectedCount >= project.maxMembers) {
      res.status(400); throw new Error("Project is now full.");
    }

    // Save payment record
    const order = await Order.findOne({ razorpayOrderId: orderId });
    await Payment.create({
      userId: req.user._id,
      projectId,
      razorpayOrderId: orderId,
      razorpayPaymentId: captured.id,
      razorpaySignature: "",
      paymentMethod: captured.method || "upi",
      amount: order?.amount || project.price,
      status: "success",
      paymentDate: new Date()
    });

    // Update order status
    if (order) { order.status = "success"; await order.save(); }

    // Assign project to student and clear pending state
    const student = await Student.findOne({ user: req.user._id });
    if (student) {
      student.project = projectId;
      student.pendingProject = null;
      student.paymentStatus = "paid";
      student.applicationStatus = "active";
      student.transactionId = captured.id;
      await student.save();
    }

    // Update PaymentAttempt
    await PaymentAttempt.findOneAndUpdate(
      { userId: req.user._id, projectId, orderId },
      { status: "success", razorpayPaymentId: captured.id, paymentMethod: captured.method || "upi" },
      { sort: { attemptedAt: -1 } }
    );

    return res.json({ success: true, paid: true, paymentId: captured.id });
  } catch (error) {
    next(error);
  }
};


export const getStudentPaymentHistory = async (req, res, next) => {
  try {
    const payments = await Payment.find({ userId: req.user._id })
      .populate("projectId", "title price domain")
      .sort({ paymentDate: -1 });

    res.json({
      success: true,
      payments
    });
  } catch (error) {
    next(error);
  }
};

export const getAllPaymentsForAdmin = async (req, res, next) => {
  try {
    const payments = await Payment.find()
      .populate("userId", "name email")
      .populate("projectId", "title domain price")
      .sort({ paymentDate: -1 });

    res.json({
      success: true,
      payments
    });
  } catch (error) {
    next(error);
  }
};

export const getPaymentAnalyticsForAdmin = async (req, res, next) => {
  try {
    const totalRev = await Payment.aggregate([
      { $match: { status: "success" } },
      { $group: { _id: null, total: { $sum: "$amount" } } }
    ]);

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const todayRev = await Payment.aggregate([
      { $match: { status: "success", paymentDate: { $gte: todayStart, $lte: todayEnd } } },
      { $group: { _id: null, total: { $sum: "$amount" } } }
    ]);

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

    const monthlyRev = await Payment.aggregate([
      { $match: { status: "success", paymentDate: { $gte: startOfMonth, $lte: endOfMonth } } },
      { $group: { _id: null, total: { $sum: "$amount" } } }
    ]);

    const totalTransactions = await Payment.countDocuments();
    const successfulPayments = await Payment.countDocuments({ status: "success" });
    const failedPayments = await Payment.countDocuments({ status: "failed" });

    res.json({
      success: true,
      analytics: {
        totalRevenue: totalRev[0]?.total || 0,
        todayRevenue: todayRev[0]?.total || 0,
        monthlyRevenue: monthlyRev[0]?.total || 0,
        totalTransactions,
        successfulPayments,
        failedPayments
      }
    });
  } catch (error) {
    next(error);
  }
};

// ── Cancel Payment ─────────────────────────────────────────────────────────
export const cancelPayment = async (req, res, next) => {
  try {
    const { orderId } = req.body;
    const student = await Student.findOne({ user: req.user._id });
    if (!student) { res.status(404); throw new Error("Student profile not found."); }

    // Mark application as payment_failed (keeps pendingProject)
    student.applicationStatus = "payment_failed";
    await student.save();

    // Update the PaymentAttempt record
    if (orderId) {
      await PaymentAttempt.findOneAndUpdate(
        { userId: req.user._id, orderId },
        { status: "cancelled", errorReason: "Cancelled by student" },
        { sort: { attemptedAt: -1 } }
      );
      await Order.findOneAndUpdate({ razorpayOrderId: orderId }, { status: "failed" });
    }

    res.json({ success: true, applicationStatus: "payment_failed" });
  } catch (error) {
    next(error);
  }
};

// ── Retry Payment (create a fresh order for existing pendingProject) ────────
export const retryPayment = async (req, res, next) => {
  try {
    const student = await Student.findOne({ user: req.user._id });
    if (!student) { res.status(404); throw new Error("Student profile not found."); }

    const projectId = student.pendingProject;
    if (!projectId) { res.status(400); throw new Error("No pending project found to retry payment for."); }

    const project = await Project.findById(projectId);
    if (!project) { res.status(404); throw new Error("Project not found."); }

    // Check slot availability
    const selectedCount = await Student.countDocuments({ project: projectId });
    if (selectedCount >= project.maxMembers) {
      res.status(400); throw new Error("This project has reached its maximum member limit.");
    }

    // Check if student already purchased (race condition guard)
    const existingPayment = await Payment.findOne({ userId: req.user._id, projectId, status: "success" });
    if (existingPayment) {
      // Already paid — just activate
      student.project = projectId;
      student.pendingProject = null;
      student.paymentStatus = "paid";
      student.applicationStatus = "active";
      await student.save();
      return res.json({ success: true, alreadyPaid: true });
    }

    // Create a fresh Razorpay order
    const razorpayOrder = await getRazorpayInstance().orders.create({
      amount: project.price * 100,
      currency: "INR",
      receipt: `retry_${Date.now()}`
    });

    await Order.create({
      userId: req.user._id,
      projectId,
      razorpayOrderId: razorpayOrder.id,
      amount: project.price,
      currency: "INR",
      status: "pending"
    });

    // Set back to pending_payment
    student.applicationStatus = "pending_payment";
    await student.save();

    // Log new attempt
    await PaymentAttempt.create({
      userId: req.user._id,
      projectId,
      orderId: razorpayOrder.id,
      amount: project.price,
      status: "initiated"
    });

    res.status(201).json({
      success: true,
      orderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: "INR",
      projectId: String(projectId)
    });
  } catch (error) {
    next(error);
  }
};

// ── Get Pending Application ────────────────────────────────────────────────
export const getPendingApplication = async (req, res, next) => {
  try {
    const student = await Student.findOne({ user: req.user._id }).populate("pendingProject");
    if (!student) { res.status(404); throw new Error("Student profile not found."); }

    if (!student.pendingProject || student.applicationStatus === "active") {
      return res.json({ success: true, hasPending: false });
    }

    // Get latest order for this pending project
    const latestOrder = await Order.findOne({
      userId: req.user._id,
      projectId: student.pendingProject._id
    }).sort({ createdAt: -1 });

    // Get payment attempts count
    const attemptCount = await PaymentAttempt.countDocuments({
      userId: req.user._id,
      projectId: student.pendingProject._id
    });

    res.json({
      success: true,
      hasPending: true,
      pendingProject: student.pendingProject,
      applicationStatus: student.applicationStatus,
      latestOrderId: latestOrder?.razorpayOrderId || null,
      attemptCount
    });
  } catch (error) {
    next(error);
  }
};
