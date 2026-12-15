import { Router } from "express";
import mongoose from "mongoose";
import { applicationInput } from "../validation/application.js";

const statuses = ["Saved", "Applied", "Interview", "Offer", "Rejected"];

export function createApplicationRouter(Application) {
  const router = Router();

  router.get("/stats", async (req, res, next) => {
    try {
      const counts = await Application.aggregate([
        { $match: { owner: req.account._id } },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]);
      const byStatus = Object.fromEntries(statuses.map((status) => [status, 0]));
      for (const item of counts) byStatus[item._id] = item.count;

      const now = new Date();
      const weekAhead = new Date(now);
      weekAhead.setDate(weekAhead.getDate() + 7);
      const [upcoming, total] = await Promise.all([
        Application.countDocuments({
          owner: req.account._id,
          deadline: { $gte: now, $lte: weekAhead },
        }),
        Application.countDocuments({ owner: req.account._id }),
      ]);

      res.json({
        total,
        byStatus,
        upcomingDeadlines: upcoming,
        responseRate:
          total === 0
            ? 0
            : Math.round(((byStatus.Interview + byStatus.Offer) / total) * 100),
      });
    } catch (error) {
      next(error);
    }
  });

  router.get("/", async (req, res, next) => {
    try {
      const { status, search } = req.query;
      const filter = { owner: req.account._id };

      if ((status !== undefined && typeof status !== "string") ||
          (search !== undefined && typeof search !== "string")) {
        return res.status(400).json({ error: "Status and search filters must be single values." });
      }

      if (status && status !== "All") {
        if (!statuses.includes(status)) {
          return res.status(400).json({ error: "Invalid status filter." });
        }
        filter.status = status;
      }

      if (search?.trim()) {
        const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        filter.$or = [
          { company: { $regex: escaped, $options: "i" } },
          { role: { $regex: escaped, $options: "i" } },
        ];
      }

      const applications = await Application.find(filter).sort({ updatedAt: -1 }).lean();
      res.json(applications);
    } catch (error) {
      next(error);
    }
  });

  router.post("/", async (req, res, next) => {
    try {
      const parsed = applicationInput.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: "Please check the highlighted fields.",
          details: parsed.error.flatten().fieldErrors,
        });
      }

      const application = await Application.create({
        ...parsed.data,
        owner: req.account._id,
      });
      res.status(201).json(application);
    } catch (error) {
      next(error);
    }
  });

  router.patch("/:id", async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ error: "Invalid application ID." });
      }
      if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
        return res.status(400).json({ error: "Request body must be an object." });
      }

      const parsed = applicationInput.partial().safeParse(req.body);
      if (!parsed.success || Object.keys(req.body).length === 0) {
        return res.status(400).json({
          error: "Please check the fields and try again.",
          details: parsed.success ? {} : parsed.error.flatten().fieldErrors,
        });
      }

      const application = await Application.findOneAndUpdate(
        { _id: req.params.id, owner: req.account._id },
        parsed.data,
        { returnDocument: "after", runValidators: true },
      );
      if (!application) return res.status(404).json({ error: "Application not found." });
      res.json(application);
    } catch (error) {
      next(error);
    }
  });

  router.delete("/:id", async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ error: "Invalid application ID." });
      }

      const application = await Application.findOneAndDelete({
        _id: req.params.id,
        owner: req.account._id,
      });
      if (!application) return res.status(404).json({ error: "Application not found." });
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  return router;
}
