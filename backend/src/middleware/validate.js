import { badRequest } from "../lib/errors.js";

/** Validate req[part] with a zod schema and replace it with the parsed value. */
export const validate = (schema, part = "body") => (req, _res, next) => {
  const r = schema.safeParse(req[part]);
  if (!r.success) {
    const details = r.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }));
    return next(badRequest(details[0]?.message || "Invalid input.", details));
  }
  req[part] = r.data;
  next();
};
