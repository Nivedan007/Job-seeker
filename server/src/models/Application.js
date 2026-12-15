import mongoose from "mongoose";

const applicationSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Account",
      required: true,
    },
    company: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    role: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    status: {
      type: String,
      enum: ["Saved", "Applied", "Interview", "Offer", "Rejected"],
      default: "Saved",
    },
    workType: {
      type: String,
      enum: ["On-site", "Hybrid", "Remote"],
      default: "Hybrid",
    },
    location: {
      type: String,
      trim: true,
      maxlength: 100,
      default: "",
    },
    url: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: "",
    },
    appliedAt: {
      type: Date,
      default: null,
    },
    deadline: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true, versionKey: false },
);

applicationSchema.index({ status: 1, updatedAt: -1 });
applicationSchema.index({ deadline: 1 });
applicationSchema.index({ owner: 1, updatedAt: -1 });

export default mongoose.model("Application", applicationSchema);
