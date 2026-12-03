import Student from "../models/Student.js";

const roleCodes = {
  student: "STU",
  mentor: "MEN",
  admin: "ADM",
  "company-admin": "CAD"
};

const padCount = (count) => String(count).padStart(3, "0");

export const generateInternId = async (role = "student", date = new Date()) => {
  const year = String(date.getFullYear()).slice(-2);
  const roleCode = roleCodes[role] || String(role).slice(0, 3).toUpperCase();
  const prefix = `${year}${roleCode}`;
  const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  let count = await Student.countDocuments({ internId: new RegExp(`^${escapedPrefix}\\d+$`) });
  let internId = `${prefix}${padCount(count + 1)}`;

  while (await Student.exists({ internId })) {
    count += 1;
    internId = `${prefix}${padCount(count + 1)}`;
  }

  return internId;
};
