import rateLimit from "express-rate-limit";

const make = (windowMs, limit, message) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: { code: "RATE_LIMITED", message } },
  });

export const globalLimiter = make(15 * 60_000, 600, "Too many requests. Please slow down.");
export const verifyLimiter = make(60_000, 40, "Too many verification attempts. Please wait a minute.");
export const submitLimiter = make(60 * 60_000, 20, "Too many submissions. Please try again later.");
export const adminWriteLimiter = make(60_000, 60, "Too many admin actions. Please wait a moment.");
