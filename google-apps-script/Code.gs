/**
 * Adhvik Fine Foods LLP — website enquiry receiver
 * ------------------------------------------------
 * Saves every website enquiry as a new row in this Google Sheet
 * and emails it to NOTIFY_EMAIL.
 *
 * Setup (about 5 minutes) is described in README.md →
 * "Enquiries to Google Sheet + email".
 */

// 1) Change this to the inbox that should receive enquiries.
//    Several addresses can be separated by commas.
const NOTIFY_EMAIL = "aks.aditya2017@gmail.com";

// 2) The Google Sheet that receives enquiries (the long ID in its address).
//    Leave "" if this script was opened from the Sheet (Extensions → Apps Script).
const SHEET_ID = "1ZiJ1J0wlwLm45mdhC72SNMi7xRKdcHwv-KX2Kq6PsMI";

// 3) Optional: the tab name the enquiries are written to.
const SHEET_NAME = "Enquiries";

const COLUMNS = [
  ["timestamp", "Received at"],
  ["name", "Name"],
  ["company", "Company"],
  ["email", "Email"],
  ["phone", "Phone / WhatsApp"],
  ["country", "Country / city"],
  ["interest", "Product enquired"],
  ["category", "Category"],
  ["trigger", "Triggered from"],
  ["quantity", "Quantity"],
  ["message", "Message"],
  ["page", "Page"]
];

function doPost(e) {
  const p = (e && e.parameter) || {};

  // Spam trap: real visitors never fill the hidden "website" field.
  if (p.website) return json_({ ok: true });

  // Minimal validation
  if (!p.name || !p.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)) {
    return json_({ ok: false, error: "Missing name or valid email" });
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sheet = getSheet_();
    const row = COLUMNS.map(([key]) =>
      key === "timestamp" ? new Date() : safeCell_(String(p[key] || "").slice(0, 2000))
    );
    sheet.appendRow(row);
  } finally {
    lock.releaseLock();
  }

  sendEmail_(p);
  return json_({ ok: true });
}

// Lets you open the web-app URL in a browser to check it is live.
function doGet() {
  return json_({ ok: true, message: "Adhvik Fine Foods enquiry endpoint is running." });
}

function getSheet_() {
  const ss = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(COLUMNS.map(([, label]) => label));
    sheet.getRange(1, 1, 1, COLUMNS.length)
      .setFontWeight("bold").setBackground("#27386d").setFontColor("#ffffff");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function sendEmail_(p) {
  const rows = COLUMNS.filter(([k]) => k !== "timestamp")
    .map(([k, label]) =>
      `<tr><td style="padding:8px 12px;background:#f0f0d4;font-weight:bold;color:#27386d;white-space:nowrap">${label}</td>` +
      `<td style="padding:8px 12px;border-bottom:1px solid #eee">${esc_(p[k] || "-").replace(/\n/g, "<br>")}</td></tr>`)
    .join("");
  const html =
    `<div style="font-family:Arial,sans-serif;max-width:640px">` +
    `<h2 style="color:#27386d;margin:0 0 4px">New website enquiry</h2>` +
    `<p style="color:#666;margin:0 0 16px">Adhvik Fine Foods LLP</p>` +
    `<table style="border-collapse:collapse;width:100%">${rows}</table>` +
    `<p style="color:#666;font-size:12px;margin-top:16px">Reply to this email to answer ${esc_(p.name)} directly.</p></div>`;

  MailApp.sendEmail({
    to: NOTIFY_EMAIL,
    replyTo: p.email,
    name: "Adhvik Fine Foods Website",
    subject: `New enquiry: ${p.interest || "General"} (${p.trigger || "website"}) — ${p.company || p.name}`,
    htmlBody: html
  });
}

// Stop values like "=HYPERLINK(...)" being run as spreadsheet formulas.
function safeCell_(v) {
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}

function esc_(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Run this once from the editor (select "testSetup" ▸ Run) to authorise
// the script and check that the sheet + email work.
function testSetup() {
  doPost({ parameter: {
    name: "Test Enquiry", email: "test@example.com", phone: "+91 00000 00000",
    country: "New Delhi", interest: "Schezwan Sauce 1 kg", quantity: "10 cartons",
    category: "Specialised Sauces", trigger: "Setup test",
    message: "This is a test from the setup script.", page: "-"
  }});
}
