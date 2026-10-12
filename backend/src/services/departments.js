import { db } from "../lib/supabase.js";
import { badRequest } from "../lib/errors.js";
import { logger } from "../lib/logger.js";

export const DEFAULT_DEPARTMENTS = [
  // Faculty of Engineering
  { code: "EEE", name: "Electrical & Electronic Engineering", faculty: "Faculty of Engineering", degree: "Bachelor of Science in Electrical and Electronic Engineering", majors: [] },
  { code: "CE", name: "Civil Engineering", faculty: "Faculty of Engineering", degree: "Bachelor of Science in Civil Engineering", majors: [] },
  { code: "ICE", name: "Information and Communication Engineering", faculty: "Faculty of Engineering", degree: "Bachelor of Science in Information and Communication Engineering", majors: [] },
  { code: "TE", name: "Textile Engineering", faculty: "Faculty of Engineering", degree: "Bachelor of Science in Textile Engineering", majors: [] },
  { code: "ARCH", name: "Architecture", faculty: "Faculty of Engineering", degree: "Bachelor of Architecture", majors: [] },
  // Faculty of Science and Information Technology
  { code: "CSE", name: "Computer Science & Engineering", faculty: "Faculty of Science and Information Technology", degree: "Bachelor of Science in Computer Science and Engineering", majors: [] },
  { code: "SWE", name: "Software Engineering", faculty: "Faculty of Science and Information Technology", degree: "Bachelor of Science in Software Engineering", majors: ["Cyber Security", "Data Science", "Robotics and Embedded Systems"] },
  { code: "CIS", name: "Computing & Information System", faculty: "Faculty of Science and Information Technology", degree: "Bachelor of Science in Computing and Information System", majors: [] },
  { code: "MCT", name: "Multimedia & Creative Technology", faculty: "Faculty of Science and Information Technology", degree: "Bachelor of Science in Multimedia and Creative Technology", majors: [] },
  { code: "ITM", name: "Information Technology and Management", faculty: "Faculty of Science and Information Technology", degree: "Bachelor of Science in Information Technology and Management", majors: [] },
  { code: "ESDM", name: "Environmental Science and Disaster Management", faculty: "Faculty of Science and Information Technology", degree: "Bachelor of Science in Environmental Science and Disaster Management", majors: [] },
  { code: "PESS", name: "Physical Education & Sports Science", faculty: "Faculty of Science and Information Technology", degree: "Bachelor of Science in Physical Education and Sports Science", majors: [] },
  // Faculty of Business and Entrepreneurship
  { code: "BBA", name: "Business Administration", faculty: "Faculty of Business and Entrepreneurship", degree: "Bachelor of Business Administration", majors: [] },
  { code: "MGT", name: "Management", faculty: "Faculty of Business and Entrepreneurship", degree: "Bachelor's Degree in Management", majors: [] },
  { code: "RE", name: "Real Estate", faculty: "Faculty of Business and Entrepreneurship", degree: "Bachelor's Degree in Real Estate", majors: [] },
  { code: "THM", name: "Tourism & Hospitality Management", faculty: "Faculty of Business and Entrepreneurship", degree: "Bachelor's Degree in Tourism and Hospitality Management", majors: [] },
  { code: "IE", name: "Innovation & Entrepreneurship", faculty: "Faculty of Business and Entrepreneurship", degree: "Bachelor's Degree in Innovation and Entrepreneurship", majors: [] },
  { code: "FB", name: "Finance and Banking", faculty: "Faculty of Business and Entrepreneurship", degree: "Bachelor's Degree in Finance and Banking", majors: [] },
  { code: "ACC", name: "Accounting", faculty: "Faculty of Business and Entrepreneurship", degree: "Bachelor's Degree in Accounting", majors: [] },
  { code: "MKT", name: "Marketing", faculty: "Faculty of Business and Entrepreneurship", degree: "Bachelor's Degree in Marketing", majors: [] },
  // Faculty of Health and Life Sciences
  { code: "PHARM", name: "Pharmacy", faculty: "Faculty of Health and Life Sciences", degree: "Bachelor of Pharmacy", majors: [] },
  { code: "PH", name: "Public Health", faculty: "Faculty of Health and Life Sciences", degree: "Bachelor's Degree in Public Health", majors: [] },
  { code: "NFE", name: "Nutrition & Food Engineering", faculty: "Faculty of Health and Life Sciences", degree: "Bachelor of Science in Nutrition and Food Engineering", majors: [] },
  { code: "AGS", name: "Agricultural Science", faculty: "Faculty of Health and Life Sciences", degree: "Bachelor of Science in Agricultural Science", majors: [] },
  { code: "GEB", name: "Genetic Engineering and Biotechnology", faculty: "Faculty of Health and Life Sciences", degree: "Bachelor of Science in Genetic Engineering and Biotechnology", majors: [] },
  // Faculty of Humanities and Social Sciences
  { code: "ENG", name: "English", faculty: "Faculty of Humanities and Social Sciences", degree: "Bachelor of Arts (Honours) in English", majors: [] },
  { code: "LAW", name: "Law", faculty: "Faculty of Humanities and Social Sciences", degree: "Bachelor of Laws (Honours)", majors: [] },
  { code: "JMC", name: "Journalism & Mass Communication", faculty: "Faculty of Humanities and Social Sciences", degree: "Bachelor's Degree in Journalism and Mass Communication", majors: [] },
  { code: "DS", name: "Development Studies", faculty: "Faculty of Humanities and Social Sciences", degree: "Bachelor's Degree in Development Studies", majors: [] },
  { code: "ISLM", name: "Information Science and Library Management", faculty: "Faculty of Humanities and Social Sciences", degree: "Bachelor's Degree in Information Science and Library Management", majors: [] },
];

let cache = { at: 0, list: [] };

export async function listDepartments() {
  if (Date.now() - cache.at < 5 * 60_000 && cache.list.length) return cache.list;
  try {
    const { data, error } = await db
      .from("departments")
      .select("code, name, faculty, degree, majors")
      .eq("active", true)
      .order("sort");

    if (error || !data || data.length === 0) {
      if (error) logger.warn({ err: error.message }, "Departments table not ready, using static fallback");
      return DEFAULT_DEPARTMENTS;
    }
    cache = { at: Date.now(), list: data };
    return data;
  } catch (err) {
    logger.warn({ err: err.message }, "Error loading departments from database, using static fallback");
    return DEFAULT_DEPARTMENTS;
  }
}

export async function getDepartment(code) {
  const d = (await listDepartments()).find((x) => x.code === code);
  if (!d) throw badRequest("Unknown department.");
  return d;
}
