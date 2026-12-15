import "dotenv/config";
import mongoose from "mongoose";
import Account from "./models/Account.js";
import Application from "./models/Application.js";

const daysFromToday = (offset) => {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + offset);
  return date;
};

const examples = [
  {
    company: "Linear",
    role: "Software Engineer Intern",
    status: "Interview",
    workType: "Remote",
    location: "Remote",
    appliedAt: daysFromToday(-8),
    deadline: daysFromToday(3),
    notes: "Technical screen with the platform team.",
  },
  {
    company: "Vercel",
    role: "Frontend Engineering Intern",
    status: "Applied",
    workType: "Hybrid",
    location: "New York, NY",
    appliedAt: daysFromToday(-6),
    notes: "Tailor portfolio around React and accessibility.",
  },
  {
    company: "Figma",
    role: "Product Engineering Intern",
    status: "Saved",
    workType: "Hybrid",
    location: "San Francisco, CA",
    deadline: daysFromToday(10),
  },
  {
    company: "Stripe",
    role: "Backend Engineering Intern",
    status: "Applied",
    workType: "On-site",
    location: "Seattle, WA",
    appliedAt: daysFromToday(-5),
    notes: "Referral from alumni network.",
  },
  {
    company: "Notion",
    role: "Full Stack Intern",
    status: "Offer",
    workType: "Hybrid",
    location: "San Francisco, CA",
    appliedAt: daysFromToday(-14),
  },
  {
    company: "Arc",
    role: "Software Developer Intern",
    status: "Saved",
    workType: "Remote",
    location: "Remote",
    deadline: daysFromToday(6),
  },
];

try {
  await mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/pathway");
  const email = process.env.SEED_EMAIL?.trim().toLowerCase();
  if (!email) {
    throw new Error("Set SEED_EMAIL to the email address of the account that should receive the sample applications.");
  }
  const account = await Account.findOne({ email }).select("_id");
  if (!account) throw new Error(`No account found for ${email}. Create an account before seeding.`);

  const existingCount = await Application.countDocuments({ owner: account._id });
  if (existingCount > 0) {
    throw new Error(`This account already has ${existingCount} application(s). No data was changed; seed an empty account.`);
  }
  await Application.insertMany(examples.map((example) => ({ ...example, owner: account._id })));
  console.log(`Inserted ${examples.length} sample applications.`);
} catch (error) {
  console.error(`Unable to seed the database: ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
