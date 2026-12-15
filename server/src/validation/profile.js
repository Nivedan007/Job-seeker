import { z } from "zod";

const text = (max) => z.string().trim().max(max).default("");
const month = z.string().regex(/^$|^\d{4}-(0[1-9]|1[0-2])$/, "Use a valid month").default("");

const educationInput = z.object({
  institution: text(120),
  degree: text(100),
  fieldOfStudy: text(100),
  startDate: month,
  endDate: month,
  description: text(500),
}).strict();

export const profileInput = z.object({
  fullName: text(100),
  headline: text(120),
  phone: text(40),
  location: text(100),
  summary: text(1500),
  skills: text(500),
  education: z.array(educationInput).max(10, "Add up to 10 education entries"),
}).strict();
