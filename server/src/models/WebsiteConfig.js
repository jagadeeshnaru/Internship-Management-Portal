import mongoose from "mongoose";

const websiteConfigSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: "website" },
    showLandingPage: { type: Boolean, default: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" }
  },
  { timestamps: true, collection: "websiteConfigs" }
);

const WebsiteConfig = mongoose.model("WebsiteConfig", websiteConfigSchema);

export default WebsiteConfig;
