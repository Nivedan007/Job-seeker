import { z } from "zod";

function isHttpUrl(value) {
  if (value === "") return true;
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

const dateField = z
  .string()
  .refine((value) => value === "" || !Number.isNaN(Date.parse(value)), "Enter a valid date")
  .optional()
  .transform((value) => (value ? new Date(value) : null));

export const applicationInput = z
  .object({
    company: z.string().trim().min(1, "Company is required").max(100),
    role: z.string().trim().min(1, "Role is required").max(120),
    status: z.enum(["Saved", "Applied", "Interview", "Offer", "Rejected"]).optional(),
    workType: z.enum(["On-site", "Hybrid", "Remote"]).optional(),
    location: z.string().trim().max(100).optional(),
    url: z
      .string()
      .trim()
      .max(500)
      .refine(isHttpUrl, "Enter a valid HTTP or HTTPS URL")
      .optional(),
    notes: z.string().trim().max(2000).optional(),
    appliedAt: dateField,
    deadline: dateField,
  })
  .strict();
