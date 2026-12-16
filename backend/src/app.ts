import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import compression from "compression";
import { rateLimit } from "express-rate-limit";
import { env } from "./config/env";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import { authRouter } from "./routes/auth";
import { usersRouter } from "./routes/users";
import { projectsRouter } from "./routes/projects";
import { tasksRouter } from "./routes/tasks";
import { commentsRouter } from "./routes/comments";
import { discussionsRouter } from "./routes/discussions";
import { progressRouter } from "./routes/progress";
import { documentsRouter } from "./routes/documents";
import { notificationsRouter } from "./routes/notifications";
import { dashboardRouter } from "./routes/dashboard";
import { reportsRouter } from "./routes/reports";
import { activityRouter } from "./routes/activity";
import { searchRouter } from "./routes/search";
import { calendarRouter } from "./routes/calendar";
import { filesRouter } from "./routes/files";

export function createApp() {
  const app = express();
  app.set("trust proxy", 1);
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  app.use(
    cors({
      origin: env.frontendUrl,
      credentials: true,
    }),
  );
  app.use(compression({ threshold: 1024 }));
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());
  app.use((req, res, next) => {
    if (req.path.startsWith("/api/")) {
      res.setHeader("Cache-Control", "private, no-store");
      res.setHeader("Pragma", "no-cache");
    }
    next();
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, error: { code: "RATE_LIMITED", message: "Too many attempts. Please try again later." } },
  });

  app.get("/health", (_req, res) => {
    res.json({ success: true, data: { status: "ok", service: "projectflow-backend" } });
  });

  app.use("/api/auth/login", authLimiter);
  app.use("/api/auth/register", authLimiter);
  app.use("/api/auth", authRouter);
  app.use("/api/users", usersRouter);
  app.use("/api/projects", projectsRouter);
  app.use("/api/tasks", tasksRouter);
  app.use("/api/comments", commentsRouter);
  app.use("/api/discussions", discussionsRouter);
  app.use("/api/progress", progressRouter);
  app.use("/api/documents", documentsRouter);
  app.use("/api/notifications", notificationsRouter);
  app.use("/api/dashboard", dashboardRouter);
  app.use("/api/reports", reportsRouter);
  app.use("/api/activity", activityRouter);
  app.use("/api/search", searchRouter);
  app.use("/api/calendar", calendarRouter);
  app.use("/api/files", filesRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
