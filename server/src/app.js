import cors from "cors";
import express from "express";
import Application from "./models/Application.js";
import { createApplicationRouter } from "./routes/applications.js";

export function createApp({ applicationModel = Application } = {}) {
  const app = express();
  app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5173" }));
  app.use(express.json({ limit: "20kb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", database: applicationModel.db.readyState === 1 ? "connected" : "disconnected" });
  });
  app.use("/api/applications", createApplicationRouter(applicationModel));

  app.use((_req, res) => res.status(404).json({ error: "Route not found." }));
  app.use((error, _req, res, _next) => {
    if (error.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Request body must be valid JSON." });
    }
    if (error.name === "ValidationError") {
      return res.status(400).json({ error: "Application data is invalid.", details: error.message });
    }
    console.error(error);
    return res.status(500).json({ error: "Something went wrong. Please try again." });
  });

  return app;
}
