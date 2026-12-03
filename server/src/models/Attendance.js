import mongoose from "mongoose";

const attendanceSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    loginTime: { type: Date, required: true },
    logoutTime: { type: Date },
    date: { type: String, required: true },
    status: {
      type: String,
      enum: ["present", "checked-in", "completed"],
      default: "checked-in"
    }
  },
  { timestamps: true, collection: "attendance" }
);

const Attendance = mongoose.model("Attendance", attendanceSchema);

export default Attendance;
