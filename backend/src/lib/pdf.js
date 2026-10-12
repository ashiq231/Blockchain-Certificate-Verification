// Certificate template. Every certificate uses the same layout; only the
// student's data (name, ID, department, major / non-major, CGPA) changes.
import fs from "node:fs";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import QRCode from "qrcode";
import { config } from "../config.js";
import { certLabel, majorText, verifyUrl } from "./format.js";

const NAVY = rgb(0.05, 0.19, 0.42);
const GOLD = rgb(0.69, 0.53, 0.19);
const INK = rgb(0.13, 0.15, 0.2);
const GREY = rgb(0.42, 0.45, 0.5);

const LOGO_PNG = new URL("../../assets/university-logo.png", import.meta.url);

function fitSize(font, text, size, maxWidth, min = 9) {
  let s = size;
  while (s > min && font.widthOfTextAtSize(text, s) > maxWidth) s -= 0.5;
  return s;
}

/**
 * @param {object} c certificate data
 * @returns {Promise<Uint8Array>}
 */
export async function renderCertificatePdf(c) {
  const doc = await PDFDocument.create();
  const issued = new Date(c.issuedAt);
  doc.setTitle(`${config.UNIVERSITY_SHORT} Certificate ${certLabel(c.certNo)}`);
  doc.setAuthor(config.UNIVERSITY_NAME);
  doc.setSubject(`Academic certificate of ${c.fullName}`);
  doc.setKeywords(["certificate", "blockchain", certLabel(c.certNo)]);
  doc.setProducer("DIU CertChain");
  doc.setCreator("DIU CertChain");
  doc.setCreationDate(issued);
  doc.setModificationDate(issued);

  const page = doc.addPage([841.89, 595.28]); // A4 landscape
  const { width: W, height: H } = page.getSize();
  const f = {
    serif: await doc.embedFont(StandardFonts.TimesRoman),
    serifB: await doc.embedFont(StandardFonts.TimesRomanBold),
    serifI: await doc.embedFont(StandardFonts.TimesRomanItalic),
    serifBI: await doc.embedFont(StandardFonts.TimesRomanBoldItalic),
    sans: await doc.embedFont(StandardFonts.Helvetica),
    sansB: await doc.embedFont(StandardFonts.HelveticaBold),
  };
  const center = (text, y, font, size, color = INK, maxW = W - 140) => {
    const s = fitSize(font, text, size, maxW);
    page.drawText(text, { x: (W - font.widthOfTextAtSize(text, s)) / 2, y, size: s, font, color });
    return s;
  };

  // Frame
  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: rgb(0.995, 0.99, 0.975) });
  page.drawRectangle({ x: 16, y: 16, width: W - 32, height: H - 32, borderColor: NAVY, borderWidth: 3 });
  page.drawRectangle({ x: 24, y: 24, width: W - 48, height: H - 48, borderColor: GOLD, borderWidth: 1 });
  for (const [x, y] of [[24, 24], [W - 24, 24], [24, H - 24], [W - 24, H - 24]]) {
    page.drawCircle({ x, y, size: 5, color: GOLD });
  }

  // Logo (assets/university-logo.png if present, otherwise an emblem)
  const logoY = H - 104;
  if (fs.existsSync(LOGO_PNG)) {
    const img = await doc.embedPng(fs.readFileSync(LOGO_PNG));
    const h = 58, w = (img.width / img.height) * h;
    page.drawImage(img, { x: (W - w) / 2, y: logoY, width: w, height: h });
  } else {
    page.drawCircle({ x: W / 2, y: logoY + 29, size: 29, borderColor: NAVY, borderWidth: 2, color: rgb(1, 1, 1) });
    page.drawCircle({ x: W / 2, y: logoY + 29, size: 23, borderColor: GOLD, borderWidth: 1 });
    const t = config.UNIVERSITY_SHORT;
    page.drawText(t, { x: W / 2 - f.serifB.widthOfTextAtSize(t, 17) / 2, y: logoY + 23, size: 17, font: f.serifB, color: NAVY });
  }

  center(config.UNIVERSITY_NAME.toUpperCase(), H - 130, f.serifB, 26, NAVY);
  center(config.UNIVERSITY_ADDRESS, H - 146, f.sans, 9, GREY);

  center("CERTIFICATE", H - 192, f.serifB, 34, GOLD);
  center("O F   A C A D E M I C   D E G R E E", H - 208, f.sans, 9, NAVY);

  center("This is to certify that", H - 240, f.serifI, 14, INK);
  const nameSize = center(c.fullName, H - 276, f.serifBI, 30, NAVY, W - 220);
  const nameW = f.serifBI.widthOfTextAtSize(c.fullName, nameSize);
  page.drawLine({ start: { x: (W - nameW) / 2 - 20, y: H - 284 }, end: { x: (W + nameW) / 2 + 20, y: H - 284 }, thickness: 0.6, color: GOLD });
  center(`Student ID: ${c.studentId}`, H - 300, f.sans, 10.5, INK);

  center("has successfully completed all the requirements for the degree of", H - 324, f.serif, 13, INK);
  center(c.degree, H - 348, f.serifB, 18, NAVY);
  center(`Department of ${c.departmentName}  ·  ${c.faculty}`, H - 368, f.serif, 12, INK);
  center(majorText(c.majorType, c.majorArea), H - 386, f.serifI, 12, INK);

  // CGPA line with the value in bold
  const a = "with a Cumulative Grade Point Average (CGPA) of";
  const b = Number(c.cgpa).toFixed(2);
  const gap = 5;
  const d = "out of 4.00";
  const s = 13;
  const total = f.serif.widthOfTextAtSize(a, s) + f.serifB.widthOfTextAtSize(b, s + 1) + f.serif.widthOfTextAtSize(d, s) + gap * 2;
  let x = (W - total) / 2;
  const yC = H - 410;
  page.drawText(a, { x, y: yC, size: s, font: f.serif, color: INK }); x += f.serif.widthOfTextAtSize(a, s) + gap;
  page.drawText(b, { x, y: yC, size: s + 1, font: f.serifB, color: NAVY }); x += f.serifB.widthOfTextAtSize(b, s + 1) + gap;
  page.drawText(d, { x, y: yC, size: s, font: f.serif, color: INK });

  // QR code + certificate ID (bottom left)
  const url = verifyUrl(c.certNo);
  const qrPng = await QRCode.toBuffer(url, { type: "png", margin: 1, width: 360, errorCorrectionLevel: "M" });
  const qr = await doc.embedPng(qrPng);
  page.drawImage(qr, { x: 52, y: 58, width: 92, height: 92 });
  page.drawText("Certificate ID", { x: 154, y: 132, size: 8, font: f.sans, color: GREY });
  page.drawText(certLabel(c.certNo), { x: 154, y: 116, size: 13, font: f.sansB, color: NAVY });
  page.drawText("Scan the QR code or visit", { x: 154, y: 98, size: 7.5, font: f.sans, color: GREY });
  page.drawText(url, { x: 154, y: 87, size: fitSize(f.sans, url, 7.5, 210, 5), font: f.sans, color: NAVY });
  if (c.previousCertNo) {
    page.drawText(`Supersedes ${certLabel(c.previousCertNo)}`, { x: 154, y: 72, size: 7.5, font: f.sansB, color: GOLD });
  }

  // Date of issue (centre)
  const dateText = issued.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dhaka" });
  center(dateText, 104, f.serifB, 12, INK, 160);
  page.drawLine({ start: { x: W / 2 - 70, y: 98 }, end: { x: W / 2 + 70, y: 98 }, thickness: 0.6, color: INK });
  center("Date of Issue", 86, f.sans, 8.5, GREY, 160);

  // Signature lines (right)
  for (const [label, sx] of [["Controller of Examinations", W - 330], ["Registrar", W - 170]]) {
    page.drawLine({ start: { x: sx, y: 98 }, end: { x: sx + 130, y: 98 }, thickness: 0.6, color: INK });
    page.drawText(label, { x: sx + 65 - f.sans.widthOfTextAtSize(label, 8.5) / 2, y: 86, size: 8.5, font: f.sans, color: GREY });
  }

  center(config.CERT_FOOTER_NOTE, 38, f.sans, 7, GREY, W - 120);

  return doc.save({ useObjectStreams: false });
}
