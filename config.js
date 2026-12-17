// ============================================================
// KONFIGURASI FORMULIR — cukup edit file ini.
// ============================================================
window.CF_CONFIG = {
  // 1) Tempel URL Web App Google Apps Script di sini (berakhiran /exec).
  //    Lihat README.md langkah 3.
  SCRIPT_URL: "https://script.google.com/macros/s/AKfycbwS2Erk0V8BqxvXABdnFsjPYhaCe6_oOKUWTocc5OiGRfiPkPVh0VnFPkrgXf_4Ll8xiQ/exec",

  // 2) Daftar karyawan cadangan. Dipakai hanya jika daftar dari tab
  //    "Employees" di Google Sheet tidak bisa dimuat.
  EMPLOYEES_FALLBACK: [
    // "Andi Pratama",
    // "Budi Santoso",
  ],

  // 3) Batas lampiran (MB). Google Apps Script punya batas ukuran request,
  //    jadi jangan dinaikkan terlalu tinggi.
  MAX_FILE_MB: 10,
  MAX_TOTAL_MB: 20,
};
