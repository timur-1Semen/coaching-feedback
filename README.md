# Formulir Coaching Feedback → Google Sheet

Formulir web statis (GitHub Pages) yang menyimpan jawaban ke Google Sheet lewat Google Apps Script. Lampiran disimpan ke Google Drive, dan link-nya ditulis di kolom **Attachments**.

```
Tim (browser) ──► GitHub Pages (index.html) ──POST──► Apps Script Web App ──► Google Sheet + Google Drive
```

## Setup (±10 menit, sekali saja)

1. **Buat Google Sheet** baru, misalnya "Coaching Feedback".
2. Buka **Extensions → Apps Script**, hapus isi `Code.gs`, lalu tempel isi file [`apps-script/Code.gs`](apps-script/Code.gs). Klik Save.
   - Pilih fungsi `setup`, lalu klik **Run**. Beri izin saat diminta. Akan muncul tab `Responses` dan `Employees`, serta folder Drive `Coaching Feedback Attachments`.
   - Isi nama karyawan di tab **Employees**, kolom A, mulai baris 2. Dropdown formulir otomatis mengambil daftar ini.
3. **Deploy → New deployment → Select type: Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**. Pilihan ini wajib, karena halaman GitHub Pages memanggilnya tanpa login Google.
   - Klik Deploy, lalu salin **Web app URL** (berakhiran `/exec`).
4. Edit [`config.js`](config.js) dan isi `SCRIPT_URL: "https://script.google.com/macros/s/.../exec"`.
5. Commit ke branch yang dipakai GitHub Pages. Link untuk tim: `https://<username>.github.io/coaching-feedback/`

> Jika `Code.gs` diubah, gunakan **Deploy → Manage deployments → Edit → Version: New version** agar URL tetap sama.

## Catatan penting
- **Repo publik = halaman publik.** Siapa pun yang punya link bisa membuka dan mengirim formulir. Data di Sheet tetap privat (hanya Anda), tetapi daftar nama karyawan di dropdown bisa dilihat oleh siapa pun yang membuka link.
- Tidak ada login, sehingga kolom **Coach** diisi manual dan tidak terverifikasi. Jika butuh verifikasi identitas (misalnya akun Google Workspace kantor), pakai Google Forms atau Apps Script dengan akses "Anyone within <domain>".
- Batas lampiran default: 10 MB per file dan 20 MB total (bisa diatur di `config.js`).
- Teks yang diawali `= + - @` diberi tanda `'` agar tidak dieksekusi sebagai rumus di Sheet.
