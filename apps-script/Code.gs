/**
 * Backend Google Apps Script untuk formulir Coaching Feedback.
 * - doGet  : mengirim daftar karyawan dari tab "Employees" (kolom A, mulai baris 2).
 * - doPost : menyimpan jawaban ke tab "Responses" dan lampiran ke Google Drive.
 *
 * Pasang di: Google Sheet > Extensions > Apps Script. Lihat README.md.
 */
// ID Google Sheet: bagian URL di antara /d/ dan /edit
// Contoh: https://docs.google.com/spreadsheets/d/<ID_DI_SINI>/edit
// Boleh dikosongkan JIKA script dibuat dari menu Sheet (Ekstensi > Apps Script).
const SPREADSHEET_ID = '';

const RESPONSES_SHEET = 'Responses';
const EMPLOYEES_SHEET = 'Employees';
const ATTACH_FOLDER = 'Coaching Feedback Attachments';

const HEADERS = [
  'Submission ID', 'Timestamp', 'Coach', 'Topic', 'Employee',
  'What went well', 'What needs improvement', 'Goal', 'Reality',
  'Option', 'Will/Way Forward', 'Attachments'
];
const REQUIRED = ['coach', 'topic', 'employee', 'wentWell', 'needsImprovement',
                  'goal', 'reality', 'option', 'wayForward'];

function doGet() {
  return json_({ ok: true, employees: getEmployees_() });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const data = JSON.parse(e.postData.contents);
    if (data.website) return json_({ ok: true }); // honeypot anti-spam

    const missing = REQUIRED.filter(k => !String(data[k] || '').trim());
    if (missing.length) return json_({ ok: false, error: 'Field wajib kosong: ' + missing.join(', ') });

    const tz = Session.getScriptTimeZone();
    const now = new Date();
    const id = 'CF-' + Utilities.formatDate(now, tz, 'yyyyMMdd-HHmmss') + '-' +
               Math.random().toString(36).slice(2, 6).toUpperCase();

    // Lampiran -> Google Drive
    const links = [];
    const files = Array.isArray(data.attachments) ? data.attachments : [];
    if (files.length) {
      const folder = getFolder_();
      files.forEach(f => {
        const bytes = Utilities.base64Decode(f.data);
        const blob = Utilities.newBlob(bytes, f.type || 'application/octet-stream', id + ' - ' + f.name);
        const file = folder.createFile(blob);
        if (f.description) file.setDescription(f.description);
        links.push(f.name + (f.description ? ' (' + f.description + ')' : '') + ': ' + file.getUrl());
      });
    }

    const sheet = getSheet_(RESPONSES_SHEET, HEADERS);
    sheet.appendRow([
      id, now, clean_(data.coach), clean_(data.topic), clean_(data.employee),
      clean_(data.wentWell), clean_(data.needsImprovement), clean_(data.goal),
      clean_(data.reality), clean_(data.option), clean_(data.wayForward),
      links.join('\n')
    ]);
    return json_({ ok: true, id: id });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

/** Mencegah formula injection di Sheet (teks yang diawali = + - @). */
function clean_(v) {
  const s = String(v == null ? '' : v).trim();
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function getEmployees_() {
  const sh = ss_().getSheetByName(EMPLOYEES_SHEET);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues()
    .map(r => String(r[0]).trim()).filter(Boolean);
}

function getSheet_(name, headers) {
  const ss = ss_();
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (sh.getLastRow() === 0) {
    sh.appendRow(headers);
    sh.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function getFolder_() {
  const it = DriveApp.getFoldersByName(ATTACH_FOLDER);
  return it.hasNext() ? it.next() : DriveApp.createFolder(ATTACH_FOLDER);
}

function ss_() {
  const ss = SPREADSHEET_ID ? SpreadsheetApp.openById(SPREADSHEET_ID) : SpreadsheetApp.getActive();
  if (!ss) throw new Error('Spreadsheet tidak ditemukan. Isi SPREADSHEET_ID di baris atas Code.gs.');
  return ss;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/** Jalankan sekali dari editor untuk membuat tab & memberi izin akses. */
function setup() {
  getSheet_(RESPONSES_SHEET, HEADERS);
  getSheet_(EMPLOYEES_SHEET, ['Employee Name']); // isi nama mulai baris 2
  getFolder_();
  Logger.log('Setup OK: tab Responses & Employees dibuat di "' + ss_().getName() + '"');
}
