import Inquiry from "../models/Inquiry.js";

export const createInquiry = async (req, res, next) => {
  try {
    const { name, email, phone, reason } = req.body;
    if (!name || !email || !phone || !reason) {
      res.status(400);
      throw new Error("Name, email, phone, and reason are required.");
    }

    const inquiry = await Inquiry.create({ name, email, phone, reason });
    res.status(201).json({ inquiry });
  } catch (error) {
    next(error);
  }
};

export const getInquiries = async (req, res, next) => {
  try {
    const inquiries = await Inquiry.find().sort({ createdAt: -1 });
    res.json({ inquiries });
  } catch (error) {
    next(error);
  }
};

export const updateInquiryStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!status || !["completed", "rejected"].includes(status)) {
      res.status(400);
      throw new Error("Status must be 'completed' or 'rejected'.");
    }

    const inquiry = await Inquiry.findById(req.params.id);
    if (!inquiry) {
      res.status(404);
      throw new Error("Inquiry not found.");
    }

    inquiry.status = status;
    await inquiry.save();
    res.json({ inquiry });
  } catch (error) {
    next(error);
  }
};

export const deleteInquiry = async (req, res, next) => {
  try {
    const inquiry = await Inquiry.findById(req.params.id);
    if (!inquiry) {
      res.status(404);
      throw new Error("Inquiry not found.");
    }

    await Inquiry.findByIdAndDelete(inquiry._id);
    res.json({ message: "Inquiry deleted successfully." });
  } catch (error) {
    next(error);
  }
};
