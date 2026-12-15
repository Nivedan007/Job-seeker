import { after, test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { verifyPassword } from "../src/security/passwords.js";

after(async () => mongoose.disconnect());

function createAuthTestApp() {
  const accounts = new Map();
  const sessions = new Map();
  let nextId = 1;

  const Account = {
    async create(values) {
      if (accounts.has(values.email)) {
        const error = new Error("Duplicate email");
        error.code = 11000;
        throw error;
      }
      const account = { _id: `account-${nextId++}`, ...values };
      accounts.set(account.email, account);
      return account;
    },
    findOne({ email }) {
      return { select: async () => accounts.get(email) || null };
    },
    findById(id) {
      return { select: async () => [...accounts.values()].find((account) => account._id === id) || null };
    },
    findByIdAndUpdate(id, update) {
      return {
        select: async () => {
          const account = [...accounts.values()].find((item) => item._id === id);
          if (!account) return null;
          if (update.$set) Object.assign(account, update.$set);
          if (update.$unset) {
            for (const field of Object.keys(update.$unset)) delete account[field];
          }
          return account;
        },
      };
    },
  };
  const Session = {
    async create(values) {
      const session = { _id: `session-${nextId++}`, ...values };
      sessions.set(session.tokenHash, session);
      return session;
    },
    async findOne({ tokenHash, expiresAt }) {
      const session = sessions.get(tokenHash);
      return session && session.expiresAt > expiresAt.$gt ? session : null;
    },
    async deleteOne({ tokenHash, _id }) {
      if (tokenHash) sessions.delete(tokenHash);
      if (_id) {
        for (const [key, session] of sessions) {
          if (session._id === _id) sessions.delete(key);
        }
      }
    },
  };
  const Application = {
    db: { readyState: 0 },
    async updateMany() {},
  };

  return {
    app: createApp({ accountModel: Account, sessionModel: Session, applicationModel: Application }),
    accounts,
  };
}

test("signup stores a salted password hash and creates a session", async () => {
  const { app, accounts } = createAuthTestApp();
  const response = await request(app)
    .post("/api/auth/signup")
    .send({ email: "  JOBSEEKER@example.com ", password: "A-long-demo-password-2026" });

  assert.equal(response.status, 201);
  assert.deepEqual(response.body.user, {
    id: "account-1",
    email: "jobseeker@example.com",
    profile: {
      fullName: "",
      headline: "",
      phone: "",
      location: "",
      summary: "",
      skills: "",
      education: [],
    },
    resume: null,
  });
  assert.match(response.headers["set-cookie"][0], /HttpOnly/);
  assert.match(response.headers["set-cookie"][0], /SameSite=Lax/);
  const account = accounts.get("jobseeker@example.com");
  assert.match(account.passwordHash, /^scrypt\$/);
  assert.equal(account.password, undefined);
  assert.equal(await verifyPassword("A-long-demo-password-2026", account.passwordHash), true);
  assert.equal(await verifyPassword("wrong-password", account.passwordHash), false);
});

test("login authenticates the account and logout revokes its session", async () => {
  const { app } = createAuthTestApp();
  await request(app)
    .post("/api/auth/signup")
    .send({ email: "person@example.com", password: "A-long-demo-password-2026" })
    .expect(201);

  const agent = request.agent(app);
  const login = await agent
    .post("/api/auth/login")
    .send({ email: "PERSON@example.com", password: "A-long-demo-password-2026" });
  assert.equal(login.status, 200);
  assert.equal(login.body.user.email, "person@example.com");
  assert.equal((await agent.get("/api/auth/me")).status, 200);
  assert.equal((await agent.post("/api/auth/logout")).status, 204);
  assert.equal((await agent.get("/api/auth/me")).status, 401);

  const invalidLogin = await request(app)
    .post("/api/auth/login")
    .send({ email: "person@example.com", password: "incorrect-password" });
  assert.equal(invalidLogin.status, 401);
  assert.equal(invalidLogin.body.error, "Email or password is incorrect.");
});

test("signup rejects a short password and an existing email", async () => {
  const { app } = createAuthTestApp();
  const shortPassword = await request(app)
    .post("/api/auth/signup")
    .send({ email: "person@example.com", password: "short" });
  assert.equal(shortPassword.status, 400);
  assert.ok(shortPassword.body.details.password);

  await request(app)
    .post("/api/auth/signup")
    .send({ email: "person@example.com", password: "A-long-demo-password-2026" })
    .expect(201);
  const duplicate = await request(app)
    .post("/api/auth/signup")
    .send({ email: "PERSON@example.com", password: "A-long-demo-password-2026" });
  assert.equal(duplicate.status, 409);
});

test("password verification rejects malformed stored hashes", async () => {
  assert.equal(await verifyPassword("password", "scrypt$999999999$8$1$bad$bad"), false);
  assert.equal(await verifyPassword("password", undefined), false);
});

test("profile and resume uploads persist to the authenticated account", async () => {
  const { app, accounts } = createAuthTestApp();
  const agent = request.agent(app);
  const email = "profile@example.com";
  await agent
    .post("/api/auth/signup")
    .send({ email, password: "A-long-demo-password-2026" })
    .expect(201);

  const profile = {
    fullName: "Taylor Example",
    headline: "Computer science student",
    phone: "555-0100",
    location: "Toronto",
    summary: "Interested in accessible software.",
    skills: "JavaScript, React",
    education: [{
      institution: "Example University",
      degree: "Bachelor's",
      fieldOfStudy: "Computer Science",
      startDate: "2022-09",
      endDate: "2026-06",
      description: "Honors program",
    }],
  };
  const savedProfile = await agent.patch("/api/auth/profile").send(profile);
  assert.equal(savedProfile.status, 200);
  assert.deepEqual(savedProfile.body.user.profile, profile);

  const resumeContents = Buffer.from("%PDF-1.7\nResume test data");
  const upload = await agent
    .post("/api/auth/resume")
    .attach("resume", resumeContents, { filename: "../my resume.pdf", contentType: "application/pdf" });
  assert.equal(upload.status, 200);
  assert.equal(upload.body.user.resume.filename, "my resume.pdf");
  assert.equal(upload.body.user.resume.size, resumeContents.length);
  const storedAccount = accounts.get(email);
  assert.ok(storedAccount.resume.data.equals(resumeContents));
  assert.equal(JSON.stringify(upload.body).includes("Resume test data"), false);

  const downloaded = await agent
    .get("/api/auth/resume/download")
    .buffer(true)
    .parse((response, callback) => {
      const chunks = [];
      response.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
      response.on("end", () => callback(null, Buffer.concat(chunks)));
    });
  assert.equal(downloaded.status, 200);
  assert.match(downloaded.headers["content-disposition"], /attachment/);
  assert.ok(downloaded.body.equals(resumeContents));

  const removed = await agent.delete("/api/auth/resume");
  assert.equal(removed.status, 200);
  assert.equal(removed.body.user.resume, null);
});

test("resume upload rejects unsupported and mismatched file types", async () => {
  const { app } = createAuthTestApp();
  const agent = request.agent(app);
  await agent
    .post("/api/auth/signup")
    .send({ email: "resume@example.com", password: "A-long-demo-password-2026" })
    .expect(201);

  const unsupported = await agent
    .post("/api/auth/resume")
    .attach("resume", Buffer.from("not a resume"), { filename: "notes.txt", contentType: "text/plain" });
  assert.equal(unsupported.status, 400);

  const invalidSignature = await agent
    .post("/api/auth/resume")
    .attach("resume", Buffer.from("not a PDF"), { filename: "resume.pdf", contentType: "application/pdf" });
  assert.equal(invalidSignature.status, 400);

  const oversized = await agent
    .post("/api/auth/resume")
    .attach("resume", Buffer.alloc(5 * 1024 * 1024 + 1), { filename: "large.pdf", contentType: "application/pdf" });
  assert.equal(oversized.status, 413);
});
