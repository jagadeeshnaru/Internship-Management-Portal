import fs from "fs";
import multer from "multer";
import path from "path";

const uploadDir = path.resolve("uploads", "resumes");
const workUploadDir = path.resolve("uploads", "work");
const mentorPhotoUploadDir = path.resolve("uploads", "mentors");
fs.mkdirSync(uploadDir, { recursive: true });
fs.mkdirSync(workUploadDir, { recursive: true });
fs.mkdirSync(mentorPhotoUploadDir, { recursive: true });

const createStorage = (destinationDir) =>
  multer.diskStorage({
    destination: (_req, _file, callback) => {
      callback(null, destinationDir);
    },
    filename: (req, file, callback) => {
      const ext = path.extname(file.originalname);
      const safeName = file.originalname
        .replace(ext, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      const userId = req.user ? req.user._id : "anonymous";
      callback(null, `${userId}-${Date.now()}-${safeName || "upload"}${ext}`);
    }
  });

const resumeFilter = (_req, file, callback) => {
  const allowedTypes = [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ];

  if (allowedTypes.includes(file.mimetype)) {
    callback(null, true);
    return;
  }

  callback(new Error("Resume must be a PDF, DOC, or DOCX file"));
};

const workFileFilter = (_req, file, callback) => {
  const allowedTypes = [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "image/jpeg",
    "image/png",
    "application/zip"
  ];

  if (allowedTypes.includes(file.mimetype)) {
    callback(null, true);
    return;
  }

  callback(new Error("Upload must be a PDF, DOC, DOCX, PNG, JPG, or ZIP file"));
};

const imageFileFilter = (_req, file, callback) => {
  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

  if (allowedTypes.includes(file.mimetype)) {
    callback(null, true);
    return;
  }

  callback(new Error("Profile photo must be a JPG, PNG, or WEBP image"));
};

export const uploadResume = multer({
  storage: createStorage(uploadDir),
  fileFilter: resumeFilter,
  limits: { fileSize: 5 * 1024 * 1024 }
});

export const uploadWorkFile = multer({
  storage: createStorage(workUploadDir),
  fileFilter: workFileFilter,
  limits: { fileSize: 10 * 1024 * 1024 }
});

export const uploadMentorPhoto = multer({
  storage: createStorage(mentorPhotoUploadDir),
  fileFilter: imageFileFilter,
  limits: { fileSize: 3 * 1024 * 1024 }
});

const projectPhotoUploadDir = path.resolve("uploads", "projects");
fs.mkdirSync(projectPhotoUploadDir, { recursive: true });

export const uploadProjectPhoto = multer({
  storage: createStorage(projectPhotoUploadDir),
  fileFilter: imageFileFilter,
  limits: { fileSize: 3 * 1024 * 1024 }
});

const signatureUploadDir = path.resolve("uploads", "signatures");
fs.mkdirSync(signatureUploadDir, { recursive: true });

export const uploadSignatureImage = multer({
  storage: createStorage(signatureUploadDir),
  fileFilter: imageFileFilter,
  limits: { fileSize: 3 * 1024 * 1024 }
});
