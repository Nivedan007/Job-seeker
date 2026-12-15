import mongoose from "mongoose";

const educationSchema = new mongoose.Schema(
  {
    institution: { type: String, trim: true, maxlength: 120, default: "" },
    degree: { type: String, trim: true, maxlength: 100, default: "" },
    fieldOfStudy: { type: String, trim: true, maxlength: 100, default: "" },
    startDate: { type: String, maxlength: 7, default: "" },
    endDate: { type: String, maxlength: 7, default: "" },
    description: { type: String, trim: true, maxlength: 500, default: "" },
  },
  { _id: false },
);

const profileSchema = new mongoose.Schema(
  {
    fullName: { type: String, trim: true, maxlength: 100, default: "" },
    headline: { type: String, trim: true, maxlength: 120, default: "" },
    phone: { type: String, trim: true, maxlength: 40, default: "" },
    location: { type: String, trim: true, maxlength: 100, default: "" },
    summary: { type: String, trim: true, maxlength: 1500, default: "" },
    skills: { type: String, trim: true, maxlength: 500, default: "" },
    education: { type: [educationSchema], default: [] },
  },
  { _id: false },
);

const resumeSchema = new mongoose.Schema(
  {
    originalName: { type: String, required: true, maxlength: 120 },
    contentType: {
      type: String,
      enum: [
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ],
      required: true,
    },
    size: { type: Number, required: true, min: 1, max: 5 * 1024 * 1024 },
    data: { type: Buffer, required: true, select: false },
    updatedAt: { type: Date, required: true },
  },
  { _id: false },
);

const accountSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
      unique: true,
    },
    profile: {
      type: profileSchema,
      default: () => ({}),
    },
    resume: {
      type: resumeSchema,
      default: undefined,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
  },
  { timestamps: true, versionKey: false },
);

export default mongoose.model("Account", accountSchema);
