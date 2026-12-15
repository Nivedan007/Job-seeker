import cors from "cors";
import express from "express";
import Account from "./models/Account.js";
import Application from "./models/Application.js";
import Session from "./models/Session.js";
import { createAuthRouter, createAuthenticationMiddleware } from "./routes/auth.js";
import { createApplicationRouter } from "./routes/applications.js";

export function createApp({
  applicationModel = Application,
  accountModel = Account,
  sessionModel = Session,
  authenticationMiddleware = createAuthenticationMiddleware(accountModel, sessionModel),
} = {}) {
  const app = express();
  app.use(cors({
    origin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
    credentials: true,
  }));
  app.use(express.json({ limit: "20kb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", database: applicationModel.db.readyState === 1 ? "connected" : "disconnected" });
  });
  app.use("/api/auth", createAuthRouter({
    Account: accountModel,
    Session: sessionModel,
    Application: applicationModel,
    authenticate: authenticationMiddleware,
  }));
  app.use("/api/applications", authenticationMiddleware, createApplicationRouter(applicationModel));

  app.use((_req, res) => res.status(404).json({ error: "Route not found." }));
  app.use((error, _req, res, _next) => {
    if (error.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Request body must be valid JSON." });
    }
    if (error.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({ error: "Resume files must be 5 MB or smaller." });
    }
    if (typeof error.code === "string" && error.code.startsWith("LIMIT_")) {
      return res.status(400).json({ error: "Upload one supported resume file at a time." });
    }
    if (error.statusCode === 400) {
      return res.status(400).json({ error: error.message });
    }
    if (error.name === "ValidationError") {
      return res.status(400).json({ error: "Application data is invalid.", details: error.message });
    }
    console.error(error);
    return res.status(500).json({ error: "Something went wrong. Please try again." });
  });

  return app;
}
