import { z } from "zod";

const emailField = z.string().trim().email("Enter a valid email address").max(254);
const passwordField = z
  .string()
  .min(1, "Password is required")
  .max(128, "Password must be 128 characters or fewer")
  .refine((value) => Buffer.byteLength(value, "utf8") <= 256, "Password is too long");

export const signupInput = z.object({
  email: emailField,
  password: passwordField
    .min(12, "Use at least 12 characters for your password"),
}).strict();

export const loginInput = z.object({
  email: emailField,
  password: passwordField,
}).strict();
