import mongoose from "mongoose";

const projectSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Project title is required"],
      trim: true
    },
    description: {
      type: String,
      required: [true, "Project description is required"],
      trim: true
    },
    maxMembers: {
      type: Number,
      default: 12,
      required: [true, "Max members limit is required"]
    },
    domain: {
      type: String,
      default: "General",
      trim: true
    },
    image: {
      type: String,
      default: "",
      trim: true
    },
    price: {
      type: Number,
      default: 0
    },
    duration: {
      type: String,
      default: "",
      trim: true
    },
    technologies: {
      type: [String],
      default: []
    }
  },
  { timestamps: true, collection: "projects" }
);

const Project = mongoose.model("Project", projectSchema);

export default Project;
