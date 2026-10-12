// Express application with layered security middleware.
import crypto from "node:crypto";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import hpp from "hpp";
import compression from "compression";
import pinoHttp from "pino-http";
import { ZodError } from "zod";
import { config, isProd } from "./config.js";
import { logger } from "./lib/logger.js";
import { AppError } from "./lib/errors.js";
import { globalLimiter } from "./middleware/rateLimits.js";
import { publicRouter } from "./routes/public.js";
import { studentRouter } from "./routes/student.js";
import { adminRouter } from "./routes/admin.js";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", config.TRUST_PROXY);
  app.set("etag", false);

  app.use((req, res, next) => {
    req.id = req.get("x-request-id")?.slice(0, 64) || crypto.randomUUID();
    res.set("X-Request-Id", req.id);
    next();
  });
  app.use(pinoHttp({ logger, genReqId: (req) => req.id, autoLogging: { ignore: (req) => req.url === "/api/health" } }));

  // API responses are JSON/PDF only: lock everything down.
  app.use(helmet({
    contentSecurityPolicy: { useDefaults: false, directives: { "default-src": ["'none'"], "frame-ancestors": ["'self'"] } },
    crossOriginResourcePolicy: { policy: "same-site" },
    frameguard: { action: "sameorigin" }, // PDFs are shown in an <iframe> on the same site
    hsts: isProd ? { maxAge: 63072000, includeSubDomains: true, preload: false } : false,
    referrerPolicy: { policy: "no-referrer" },
  }));
  app.use(cors({
    origin(origin, cb) {
      if (!origin || config.CORS_ORIGINS.includes(origin)) return cb(null, true);
      cb(new AppError(403, "Origin not allowed.", "CORS"));
    },
    methods: ["GET", "POST", "PUT", "PATCH"],
    allowedHeaders: ["Authorization", "Content-Type", "X-Request-Id"],
    maxAge: 600,
  }));
  app.use(globalLimiter);
  app.use(express.json({ limit: "16kb", strict: true }));
  app.use(hpp());
  app.use(compression());
  app.use((req, res, next) => { res.set("Cache-Control", "no-store"); next(); });

  app.get("/api/health", (_req, res) => res.json({ ok: true, time: new Date().toISOString() }));
  app.use("/api/public", publicRouter);
  app.use("/api/student", studentRouter);
  app.use("/api/admin", adminRouter);

  app.use((_req, _res, next) => next(new AppError(404, "Endpoint not found.", "NOT_FOUND")));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, _next) => {
    if (err?.type === "entity.too.large") err = new AppError(413, "Request body too large.");
    if (err?.type === "entity.parse.failed") err = new AppError(400, "Malformed JSON body.");
    if (err instanceof ZodError) err = new AppError(400, err.issues[0]?.message || "Invalid input.", "BAD_REQUEST");
    const status = err instanceof AppError ? err.status : 500;
    if (status >= 500) req.log.error({ err, cause: err.cause }, "Request failed");
    res.status(status).json({
      error: {
        code: err.code || "INTERNAL",
        message: status >= 500 && !(err instanceof AppError) ? "Something went wrong. Please try again." : err.message,
        details: err.details,
        requestId: req.id,
      },
    });
  });
  return app;
}
