// Input validation rules shared by all routes.
import { z } from "zod";

// Names are printed with standard PDF fonts, so Latin letters only.
export const fullName = z.string().trim()
  .min(3, "Full name must be at least 3 characters.")
  .max(100, "Full name is too long.")
  .regex(/^[A-Za-z][A-Za-z .'-]*[A-Za-z.]$/, "Use English letters only for the name (as on university records).")
  .transform((s) => s.replace(/\s+/g, " "));

// DIU student IDs look like 221-15-1234
export const studentId = z.string().trim().toUpperCase()
  .regex(/^\d{3}-\d{2}-\d{3,5}$/, "Student ID must look like 221-15-1234.");

export const departmentCode = z.string().trim().toUpperCase().regex(/^[A-Z]{2,6}$/, "Select a department.");
export const majorType = z.enum(["MAJOR", "NON_MAJOR"], { errorMap: () => ({ message: "Choose Major or Non-Major." }) });
export const majorArea = z.string().trim().max(80, "Major area is too long.")
  .regex(/^[A-Za-z0-9 &,.()'-]*$/, "Major area contains invalid characters.").optional().default("");
export const cgpa = z.coerce.number({ invalid_type_error: "CGPA must be a number." })
  .min(2, "CGPA must be at least 2.00 to graduate.").max(4, "CGPA cannot be more than 4.00.")
  .transform((n) => Math.round(n * 100) / 100);
export const reason = z.string().trim().min(10, "Please explain the issue in at least 10 characters.").max(500, "Reason is too long.");
export const note = z.string().trim().max(500).optional().default("");

const withMajorRule = (s) => s.superRefine((v, ctx) => {
  if (v.major_type === "MAJOR" && !v.major_area) ctx.addIssue({ code: "custom", path: ["major_area"], message: "Enter your major area." });
});

export const applySchema = withMajorRule(z.object({
  full_name: fullName,
  student_id: studentId,
  department_code: departmentCode,
  major_type: majorType,
  major_area: majorArea,
  cgpa,
}).strict());

export const profileSchema = withMajorRule(z.object({
  full_name: fullName,
  student_id: studentId,
  department_code: departmentCode,
  major_type: majorType,
  major_area: majorArea,
}).strict());

export const modifySchema = z.object({
  changes: z.object({
    full_name: fullName.optional(),
    department_code: departmentCode.optional(),
    major_type: majorType.optional(),
    major_area: majorArea.optional(),
    cgpa: cgpa.optional(),
  }).strict(),
  reason,
}).strict();

export const approveSchema = z.object({
  data: z.object({
    full_name: fullName.optional(),
    student_id: studentId.optional(),
    department_code: departmentCode.optional(),
    major_type: majorType.optional(),
    major_area: majorArea.optional(),
    cgpa: cgpa.optional(),
  }).strict().optional().default({}),
  note,
}).strict();

export const rejectSchema = z.object({ note: z.string().trim().min(3, "Give a short reason for rejecting.").max(500) }).strict();
export const visibilitySchema = z.object({ visible: z.boolean() }).strict();
export const revokeSchema = z.object({ reason: z.string().trim().min(5, "Give a reason.").max(200) }).strict();
export const hashSchema = z.object({ hash: z.string().regex(/^0x[0-9a-fA-F]{64}$/, "Invalid SHA-256 hash.") }).strict();
export const uuid = z.string().uuid();
