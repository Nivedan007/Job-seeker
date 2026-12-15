import { createHash, randomBytes } from "node:crypto";
import multer from "multer";
import { Router } from "express";
import { profileInput } from "../validation/profile.js";
import { hashPassword, verifyPassword } from "../security/passwords.js";
import { loginInput, signupInput } from "../validation/auth.js";

const COOKIE_NAME = "pathway_session";
const SESSION_LENGTH_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_RESUME_SIZE = 5 * 1024 * 1024;
const resumeTypes = new Map([
  [".pdf", "application/pdf"],
  [".doc", "application/msword"],
  [".docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
]);
const resumeUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_RESUME_SIZE, files: 1 },
  fileFilter(_req, file, callback) {
    const extension = file.originalname.split(".").pop()?.toLowerCase();
    const expectedType = extension ? resumeTypes.get(`.${extension}`) : null;
    if (!expectedType || file.mimetype !== expectedType) {
      const error = new Error("Choose a PDF, DOC, or DOCX resume.");
      error.statusCode = 400;
      return callback(error);
    }
    return callback(null, true);
  },
});

function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

function readSessionToken(req) {
  const cookies = req.headers.cookie?.split(";") || [];
  const sessionCookie = cookies.find((cookie) => cookie.trim().startsWith(`${COOKIE_NAME}=`));
  if (!sessionCookie) return null;
  return sessionCookie.trim().slice(COOKIE_NAME.length + 1);
}

function cookieOptions(maxAge) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api",
    ...(maxAge === undefined ? {} : { maxAge }),
  };
}

function publicAccount(account) {
  const profile = account.profile || {};
  const resume = account.resume;
  return {
    id: account._id.toString(),
    email: account.email,
    profile: {
      fullName: profile.fullName || "",
      headline: profile.headline || "",
      phone: profile.phone || "",
      location: profile.location || "",
      summary: profile.summary || "",
      skills: profile.skills || "",
      education: (profile.education || []).map((item) => ({
        institution: item.institution || "",
        degree: item.degree || "",
        fieldOfStudy: item.fieldOfStudy || "",
        startDate: item.startDate || "",
        endDate: item.endDate || "",
        description: item.description || "",
      })),
    },
    resume: resume?.originalName
      ? {
          filename: resume.originalName,
          contentType: resume.contentType,
          size: resume.size,
          updatedAt: resume.updatedAt,
        }
      : null,
  };
}

async function createSession(res, Session, account) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_LENGTH_MS);
  await Session.create({
    accountId: account._id,
    tokenHash: hashToken(token),
    expiresAt,
  });
  res.set("Cache-Control", "no-store");
  res.cookie(COOKIE_NAME, token, cookieOptions(SESSION_LENGTH_MS));
}

async function claimLegacyApplications(Application, account) {
  await Application.updateMany(
    { owner: { $exists: false } },
    { $set: { owner: account._id } },
  );
}

export function createAuthenticationMiddleware(Account, Session) {
  return async function authenticate(req, res, next) {
    const token = readSessionToken(req);
    if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
      return res.status(401).json({ error: "Please sign in to continue." });
    }

    try {
      const session = await Session.findOne({
        tokenHash: hashToken(token),
        expiresAt: { $gt: new Date() },
      });
      if (!session) {
        res.clearCookie(COOKIE_NAME, cookieOptions());
        return res.status(401).json({ error: "Please sign in to continue." });
      }

      const account = await Account.findById(session.accountId)
        .select("_id email profile resume.originalName resume.contentType resume.size resume.updatedAt");
      if (!account) {
        await Session.deleteOne({ _id: session._id });
        res.clearCookie(COOKIE_NAME, cookieOptions());
        return res.status(401).json({ error: "Please sign in to continue." });
      }

      req.account = account;
      res.set("Cache-Control", "no-store");
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

export function createAuthRouter({ Account, Session, Application, authenticate }) {
  const router = Router();

  router.post("/signup", async (req, res, next) => {
    const parsed = signupInput.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: "Please check your email and password.",
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const email = parsed.data.email.toLowerCase();
    try {
      const existing = await Account.findOne({ email }).select("_id");
      if (existing) return res.status(409).json({ error: "An account with this email already exists." });

      const account = await Account.create({
        email,
        passwordHash: await hashPassword(parsed.data.password),
      });
      await claimLegacyApplications(Application, account);
      await createSession(res, Session, account);
      return res.status(201).json({ user: publicAccount(account) });
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({ error: "An account with this email already exists." });
      }
      return next(error);
    }
  });

  router.post("/login", async (req, res, next) => {
    const parsed = loginInput.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: "Please enter a valid email and password.",
        details: parsed.error.flatten().fieldErrors,
      });
    }

    try {
      const account = await Account.findOne({ email: parsed.data.email.toLowerCase() }).select("+passwordHash");
      if (!account || !(await verifyPassword(parsed.data.password, account.passwordHash))) {
        return res.status(401).json({ error: "Email or password is incorrect." });
      }

      await claimLegacyApplications(Application, account);
      await createSession(res, Session, account);
      return res.json({ user: publicAccount(account) });
    } catch (error) {
      return next(error);
    }
  });

  router.get("/me", authenticate, (req, res) => {
    res.json({ user: publicAccount(req.account) });
  });

  router.post("/logout", async (req, res, next) => {
    const token = readSessionToken(req);
    try {
      if (token && /^[A-Za-z0-9_-]{43}$/.test(token)) {
        await Session.deleteOne({ tokenHash: hashToken(token) });
      }
      res.clearCookie(COOKIE_NAME, cookieOptions());
      return res.status(204).end();
    } catch (error) {
      return next(error);
    }
  });

  router.patch("/profile", authenticate, async (req, res, next) => {
    const parsed = profileInput.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: "Please check your profile details.",
        details: parsed.error.flatten().fieldErrors,
      });
    }

    try {
      const account = await Account.findByIdAndUpdate(
        req.account._id,
        { $set: { profile: parsed.data } },
        { returnDocument: "after", runValidators: true },
      ).select("_id email profile resume.originalName resume.contentType resume.size resume.updatedAt");
      if (!account) return res.status(404).json({ error: "Account not found." });
      return res.json({ user: publicAccount(account) });
    } catch (error) {
      return next(error);
    }
  });

  router.post("/resume", authenticate, resumeUpload.single("resume"), async (req, res, next) => {
    if (!req.file) return res.status(400).json({ error: "Choose a resume file to upload." });

    const validateSignature = {
      "application/pdf": () => req.file.buffer.subarray(0, 5).toString() === "%PDF-",
      "application/msword": () => req.file.buffer.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])),
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": () =>
        req.file.buffer.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04])),
    }[req.file.mimetype];
    if (!validateSignature || !validateSignature()) {
      return res.status(400).json({ error: "The selected file does not match its file type." });
    }

    const originalName = req.file.originalname
      .split(/[\\/]/)
      .pop()
      .replace(/[^\w .()-]/g, "_")
      .trim()
      .slice(0, 120) || "resume";
    try {
      const account = await Account.findByIdAndUpdate(
        req.account._id,
        {
          $set: {
            resume: {
              originalName,
              contentType: req.file.mimetype,
              size: req.file.size,
              data: req.file.buffer,
              updatedAt: new Date(),
            },
          },
        },
        { returnDocument: "after", runValidators: true },
      ).select("_id email profile resume.originalName resume.contentType resume.size resume.updatedAt");
      if (!account) return res.status(404).json({ error: "Account not found." });
      return res.json({ user: publicAccount(account) });
    } catch (error) {
      return next(error);
    }
  });

  router.get("/resume/download", authenticate, async (req, res, next) => {
    try {
      const account = await Account.findById(req.account._id)
        .select("+resume.data resume.originalName resume.contentType");
      if (!account?.resume?.data) return res.status(404).json({ error: "No resume has been uploaded." });
      res.set("Content-Type", account.resume.contentType);
      res.set("Cache-Control", "private, no-store");
      res.set("X-Content-Type-Options", "nosniff");
      return res.attachment(account.resume.originalName).send(account.resume.data);
    } catch (error) {
      return next(error);
    }
  });

  router.delete("/resume", authenticate, async (req, res, next) => {
    try {
      const account = await Account.findByIdAndUpdate(
        req.account._id,
        { $unset: { resume: 1 } },
        { returnDocument: "after" },
      ).select("_id email profile");
      if (!account) return res.status(404).json({ error: "Account not found." });
      return res.json({ user: publicAccount(account) });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}
