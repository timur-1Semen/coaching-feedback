/**
 * Buat 1 file Word (.docx) per karyawan dari export CSV tab "Responses".
 * Pakai: node tools/make-reports.js <responses.csv> [folder-output] [nama-karyawan]
 */
const fs = require('fs');
const path = require('path');
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType,
  ShadingType, BorderStyle, Tab, AlignmentType, HeadingLevel, Footer, PageNumber, ExternalHyperlink
} = require('docx');

// ---------- CSV parser (mendukung tanda kutip & baris baru di dalam sel) ----------
function parseCSV(text) {
  const rows = []; let row = [], cell = '', q = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows.filter(r => r.some(v => v.trim()));
  return body.map(r => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] || '').trim()])));
}

// ---------- Gaya ----------
const FONT = 'Arial', RED = 'C8102E', GREY = '6B7280', LIGHT = 'F3F4F6', BORDER = 'D9DDE3';
const PAGE_W = 11906, MARGIN = 1134, CONTENT_W = PAGE_W - 2 * MARGIN; // A4, margin 2 cm
const b = { style: BorderStyle.SINGLE, size: 4, color: BORDER };
const borders = { top: b, bottom: b, left: b, right: b };

const txt = (s, o = {}) => new TextRun({ text: s, font: FONT, size: 21, ...o });
// Tab di dalam teks diubah menjadi tab Word asli
const tabbed = (l, o) => new TextRun({ font: FONT, size: 21, ...o,
  children: l.split('\t').flatMap((part, i) => i ? [new Tab(), part] : [part]) });
const lines = (s, o = {}) => String(s || '-').split(/\r?\n/).map(l => new Paragraph({ spacing: { after: 60 }, children: [tabbed(l || ' ', o)] }));

function cell(children, w, shade) {
  return new TableCell({
    width: { size: w, type: WidthType.DXA }, borders,
    margins: { top: 90, bottom: 90, left: 120, right: 120 },
    shading: shade ? { type: ShadingType.CLEAR, color: 'auto', fill: shade } : undefined,
    children
  });
}
function kvTable(pairs, labelW = 2700) {
  const valW = CONTENT_W - labelW;
  return new Table({
    width: { size: CONTENT_W, type: WidthType.DXA }, columnWidths: [labelW, valW],
    rows: pairs.map(([k, v, sub]) => new TableRow({ cantSplit: false, children: [
      cell([new Paragraph({ children: [txt(k, { bold: true })] }),
            ...(sub ? [new Paragraph({ children: [txt(sub, { size: 17, color: GREY })] })] : [])], labelW, LIGHT),
      cell(Array.isArray(v) ? v : lines(v), valW)
    ]}))
  });
}
const h = (s, level) => new Paragraph({ heading: level, children: [new TextRun({ text: s })] });
const spacer = (a = 120) => new Paragraph({ spacing: { after: a }, children: [] });

function attachmentParas(s) {
  if (!s) return lines('-', { color: GREY });
  return s.split(/\r?\n/).filter(Boolean).map(l => {
    const m = l.match(/^(.*?):\s*(https?:\/\/\S+)$/);
    if (!m) return new Paragraph({ children: [txt(l)] });
    return new Paragraph({ spacing: { after: 60 }, children: [
      new ExternalHyperlink({ link: m[2], children: [txt(m[1], { color: '1D4ED8', underline: {} })] })
    ]});
  });
}

function sessionBlock(r, i) {
  return [
    h(`Sesi ${i + 1}: ${r['Topic'] || '-'}`, HeadingLevel.HEADING_2),
    new Paragraph({ spacing: { after: 120 }, children: [
      txt(`Tanggal: ${r['Timestamp'] || '-'}`, { color: GREY, size: 19 }),
      txt(`     ID: ${r['Submission ID'] || '-'}`, { color: GREY, size: 19 })
    ]}),
    h('Umpan balik', HeadingLevel.HEADING_3),
    kvTable([
      ['What went well', r['What went well'], 'Yang sudah baik'],
      ['What needs improvement', r['What needs improvement'], 'Yang perlu diperbaiki'],
    ]),
    spacer(),
    h('Rencana coaching (GROW)', HeadingLevel.HEADING_3),
    kvTable([
      ['Goal', r['Goal'], 'Tujuan'],
      ['Reality', r['Reality'], 'Kondisi saat ini'],
      ['Option', r['Option'], 'Pilihan tindakan'],
      ['Will / Way Forward', r['Will/Way Forward'], 'Komitmen tindakan'],
      ['Attachments', attachmentParas(r['Attachments']), 'Lampiran'],
    ]),
    spacer(),
    h('Catatan reviewer', HeadingLevel.HEADING_3),
    new Table({ width: { size: CONTENT_W, type: WidthType.DXA }, columnWidths: [CONTENT_W],
      rows: [new TableRow({ height: { value: 1300, rule: 'atLeast' }, children: [cell([new Paragraph({ children: [] })], CONTENT_W)] })] }),
    spacer(240),
  ];
}

function period(rows) {
  if (!rows.length) return '-';
  const a = rows[0]['Timestamp'].split(' ')[0], z = rows[rows.length - 1]['Timestamp'].split(' ')[0];
  return a === z ? a : `${a} s.d. ${z}`;
}

function buildDoc(name, rows, { sample } = {}) {
  const sumW = [600, 2400, CONTENT_W - 600 - 2400];
  const summary = new Table({
    width: { size: CONTENT_W, type: WidthType.DXA }, columnWidths: sumW,
    rows: [
      new TableRow({ tableHeader: true, children: ['No', 'Tanggal', 'Topik'].map((t, i) =>
        cell([new Paragraph({ children: [txt(t, { bold: true, color: 'FFFFFF' })] })], sumW[i], RED)) }),
      ...rows.map((r, i) => new TableRow({ children: [
        cell([new Paragraph({ alignment: AlignmentType.CENTER, children: [txt(String(i + 1))] })], sumW[0]),
        cell([new Paragraph({ children: [txt(r['Timestamp'] || '-')] })], sumW[1]),
        cell([new Paragraph({ children: [txt(r['Topic'] || '-')] })], sumW[2]),
      ]}))
    ]
  });
  const printed = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  return new Document({
    creator: 'Coaching Feedback', title: `Laporan Coaching - ${name}`,
    styles: {
      default: { document: { run: { font: FONT, size: 21 } } },
      paragraphStyles: [
        { id: 'Title', name: 'Title', basedOn: 'Normal', run: { font: FONT, size: 36, bold: true, color: '111827' }, paragraph: { spacing: { before: 0, after: 60 }, keepNext: true } },
        { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 28, bold: true, color: RED }, paragraph: { spacing: { before: 300, after: 120 }, keepNext: true, outlineLevel: 0 } },
        { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 25, bold: true, color: '111827' }, paragraph: { spacing: { before: 240, after: 60 }, keepNext: true, outlineLevel: 1, border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: RED, space: 4 } } } },
        { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 21, bold: true, color: '374151' }, paragraph: { spacing: { before: 120, after: 80 }, keepNext: true, outlineLevel: 2 } },
      ]
    },
    sections: [{
      properties: { page: { size: { width: PAGE_W, height: 16838 }, margin: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN } } },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [
        txt(`Laporan Coaching - ${name}   |   Halaman `, { size: 16, color: GREY }),
        new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 16, color: GREY })] })] }) },
      children: [
        new Paragraph({ style: 'Title', children: [new TextRun('Laporan Coaching Feedback')] }),
        new Paragraph({ spacing: { after: 240 }, children: [txt(`Dibuat ${printed}`, { color: GREY, size: 19 })] }),
        ...(sample ? [new Paragraph({ spacing: { after: 200 }, shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'FEF3C7' },
          children: [txt('CONTOH: isi dokumen ini adalah data rekaan untuk melihat format, bukan data asli.', { bold: true, color: '92400E' })] })] : []),
        kvTable([['Nama karyawan', name], ['Jumlah sesi', String(rows.length)],
                 ['Periode', period(rows)]]),
        h('Ringkasan sesi', HeadingLevel.HEADING_1),
        summary,
        h('Detail sesi', HeadingLevel.HEADING_1),
        ...rows.flatMap(sessionBlock),
      ]
    }]
  });
}

async function main() {
  const [csvPath, outDir = 'laporan', only, flag] = process.argv.slice(2);
  if (!csvPath) { console.error('Pakai: node tools/make-reports.js responses.csv [folder] [nama]'); process.exit(1); }
  const rows = parseCSV(fs.readFileSync(csvPath, 'utf8'));
  const byEmp = {};
  rows.forEach(r => { const n = r['Employee']; if (n) (byEmp[n] = byEmp[n] || []).push(r); });
  fs.mkdirSync(outDir, { recursive: true });
  for (const [name, list] of Object.entries(byEmp)) {
    if (only && name !== only) continue;
    const doc = buildDoc(name, list, { sample: flag === '--sample' });
    const file = path.join(outDir, `Laporan Coaching - ${name.replace(/[\\/:*?"<>|]/g, '')}.docx`);
    fs.writeFileSync(file, await Packer.toBuffer(doc));
    console.log(`${file}  (${list.length} sesi)`);
  }
}
main();
