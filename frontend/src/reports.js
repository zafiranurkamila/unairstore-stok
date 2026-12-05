// Pembuat laporan Excel (.xlsx) dan PDF. File ini dimuat hanya saat tombol export ditekan,
// jadi tidak memperberat halaman lain.
import ExcelJS from 'exceljs';
import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';
import { MOVEMENT_TYPES, todayWib } from './format.js';
import { dateLocale, t } from './i18n.js';

const GOLD = 'FFF2B705';
const GOLD_RGB = [242, 183, 5];
const DARK_RGB = [42, 36, 22];
const STRIPE_RGB = [250, 248, 241];

/** Ambil komponen waktu WIB dari ISO string. */
function wibParts(iso) {
  const d = new Date(iso);
  const p = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(d);
  const get = (k) => Number(p.find((x) => x.type === k).value);
  return { y: get('year'), m: get('month'), d: get('day'), h: get('hour'), min: get('minute') };
}

/** Tanggal untuk sel Excel: jam WIB ditulis apa adanya (Excel tidak mengenal zona waktu). */
function excelDate(iso) {
  const w = wibParts(iso);
  return new Date(Date.UTC(w.y, w.m - 1, w.d, w.h, w.min));
}

function pdfDate(iso) {
  const w = wibParts(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(w.d)}/${pad(w.m)}/${w.y} ${pad(w.h)}:${pad(w.min)}`;
}

function printedAt() {
  return new Intl.DateTimeFormat(dateLocale(), { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(new Date()) + ' WIB';
}

const rupiah = (n) => 'Rp ' + new Intl.NumberFormat(dateLocale()).format(Number(n) || 0);
const num = (n) => new Intl.NumberFormat(dateLocale()).format(Number(n) || 0);

/** Font bawaan PDF hanya mengenal huruf Latin: ganti tanda kutip miring dsb., buang emoji. */
function pdfText(s) {
  return String(s ?? '')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
}

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------------------------------------------------------------- Excel

function styleSheet(ws, { title, info, columns, headerRow }) {
  const lastCol = columns.length;
  ws.mergeCells(1, 1, 1, lastCol);
  const titleCell = ws.getCell(1, 1);
  titleCell.value = title;
  titleCell.font = { bold: true, size: 14 };
  info.forEach((line, i) => {
    ws.mergeCells(2 + i, 1, 2 + i, lastCol);
    const c = ws.getCell(2 + i, 1);
    c.value = line;
    c.font = { size: 10, color: { argb: 'FF6F7480' } };
  });

  const head = ws.getRow(headerRow);
  columns.forEach((col, i) => {
    const c = head.getCell(i + 1);
    c.value = col.header;
    c.font = { bold: true, color: { argb: 'FF2A2416' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GOLD } };
    c.alignment = { vertical: 'middle', horizontal: col.align || 'left', wrapText: true };
    c.border = { bottom: { style: 'thin', color: { argb: 'FFD9A204' } } };
    ws.getColumn(i + 1).width = col.width;
  });
  head.height = 22;
  ws.views = [{ state: 'frozen', ySplit: headerRow }];
  ws.autoFilter = { from: { row: headerRow, column: 1 }, to: { row: headerRow, column: lastCol } };
  ws.pageSetup = { orientation: 'landscape', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: `${headerRow}:${headerRow}` };
}

function addDataRows(ws, columns, rows, startRow) {
  rows.forEach((values, idx) => {
    const r = ws.getRow(startRow + idx);
    values.forEach((v, i) => {
      const c = r.getCell(i + 1);
      c.value = v;
      const col = columns[i];
      if (col.numFmt) c.numFmt = col.numFmt;
      c.alignment = { vertical: 'top', horizontal: col.align || 'left', wrapText: Boolean(col.wrap) };
      c.border = { bottom: { style: 'hair', color: { argb: 'FFEBE7DC' } } };
      if (idx % 2 === 1) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFAF8F1' } };
    });
  });
}

async function saveWorkbook(wb, filename) {
  const buf = await wb.xlsx.writeBuffer();
  download(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), filename);
}

function newWorkbook() {
  const wb = new ExcelJS.Workbook();
  wb.creator = t('Sistem Stok Unair Store');
  wb.created = new Date();
  return wb;
}

// ---------------------------------------------------------------- PDF

function pdfDoc(title, info) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  doc.setFillColor(...GOLD_RGB);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 4, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(...DARK_RGB);
  doc.text(pdfText(title), 14, 16);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(111, 116, 128);
  info.forEach((line, i) => doc.text(pdfText(line), 14, 22 + i * 4.5));
  return { doc, startY: 22 + info.length * 4.5 + 2 };
}

function pdfTable(doc, startY, head, body, columnStyles, foot) {
  autoTable(doc, {
    startY,
    head: [head.map(pdfText)],
    body: body.map((r) => r.map(pdfText)),
    foot: foot ? [foot.map(pdfText)] : undefined,
    showFoot: 'lastPage',
    theme: 'plain',
    margin: { left: 14, right: 14, bottom: 14 },
    styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 2, textColor: DARK_RGB, overflow: 'linebreak', valign: 'top' },
    headStyles: { fillColor: GOLD_RGB, textColor: DARK_RGB, fontStyle: 'bold' },
    footStyles: { fillColor: [253, 239, 191], textColor: DARK_RGB, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: STRIPE_RGB },
    columnStyles,
    // judul kolom dan baris total ikut rata kanan untuk kolom angka
    didParseCell: (data) => {
      if (data.section !== 'body') {
        const align = columnStyles[data.column.index]?.halign;
        if (align) data.cell.styles.halign = align;
      }
    },
    didDrawPage: () => {
      const w = doc.internal.pageSize.getWidth();
      const h = doc.internal.pageSize.getHeight();
      doc.setFontSize(8);
      doc.setTextColor(150, 150, 150);
      doc.text(pdfText(t('Sistem Stok Unair Store')), 14, h - 7);
      doc.text(t('Halaman {n}', { n: doc.getCurrentPageInfo().pageNumber }), w - 14, h - 7, { align: 'right' });
    },
  });
}

// ---------------------------------------------------------------- Riwayat stok

const typeLabel = (type) => (MOVEMENT_TYPES[type] ? t(MOVEMENT_TYPES[type].label) : type);

export async function exportMovements(rows, format, filterInfo) {
  const title = t('Laporan Riwayat Stok Unair Store');
  const info = [
    t('Dicetak: {d}', { d: printedAt() }),
    t('Filter: {f}', { f: filterInfo || t('semua transaksi') }),
    t('Jumlah transaksi: {n}', { n: num(rows.length) }),
  ];
  const file = `${t('riwayat-stok')}-${todayWib()}`;

  if (format === 'xlsx') {
    const columns = [
      { header: t('Waktu (WIB)'), width: 17, numFmt: 'dd/mm/yyyy hh:mm' },
      { header: t('Kode'), width: 11 },
      { header: t('Nama barang'), width: 34, wrap: true },
      { header: t('Jenis'), width: 19 },
      { header: t('Jumlah'), width: 9, align: 'right', numFmt: '#,##0' },
      { header: t('Stok gudang setelah'), width: 12, align: 'right', numFmt: '#,##0' },
      { header: t('Stok display setelah'), width: 12, align: 'right', numFmt: '#,##0' },
      { header: t('Staff'), width: 20 },
      { header: t('Catatan'), width: 40, wrap: true },
    ];
    const wb = newWorkbook();
    const ws = wb.addWorksheet(t('Riwayat stok'));
    const headerRow = info.length + 3;
    styleSheet(ws, { title, info, columns, headerRow });
    addDataRows(
      ws,
      columns,
      rows.map((m) => [
        excelDate(m.createdAt),
        m.productSku,
        m.productName,
        typeLabel(m.type),
        m.quantity,
        m.gudangAfter,
        m.displayAfter,
        m.userName,
        m.note || '',
      ]),
      headerRow + 1
    );
    await saveWorkbook(wb, `${file}.xlsx`);
    return;
  }

  const { doc, startY } = pdfDoc(title, info);
  pdfTable(
    doc,
    startY,
    [t('Waktu (WIB)'), t('Kode'), t('Nama barang'), t('Jenis'), t('Jumlah'), t('Gudang'), t('Display'), t('Staff'), t('Catatan')],
    rows.map((m) => [
      pdfDate(m.createdAt),
      m.productSku,
      m.productName,
      typeLabel(m.type),
      num(m.quantity),
      num(m.gudangAfter),
      num(m.displayAfter),
      m.userName,
      m.note || '-',
    ]),
    {
      0: { cellWidth: 27 },
      1: { cellWidth: 17 },
      2: { cellWidth: 50 },
      3: { cellWidth: 30 },
      4: { cellWidth: 18, halign: 'right' },
      5: { cellWidth: 21, halign: 'right' },
      6: { cellWidth: 17, halign: 'right' },
      7: { cellWidth: 30 },
      8: { cellWidth: 'auto' },
    }
  );
  doc.save(`${file}.pdf`);
}

// ---------------------------------------------------------------- Laporan stok barang

function stockStatus(p) {
  if (!p.active) return t('Nonaktif');
  if (p.totalStock === 0) return t('Habis');
  if (p.lowStock) return t('Menipis');
  return t('Aman');
}

export async function exportStock(products, format, filterInfo) {
  const title = t('Laporan Stok Barang Unair Store');
  const totals = products.reduce(
    (acc, p) => ({
      gudang: acc.gudang + p.stockGudang,
      display: acc.display + p.stockDisplay,
      total: acc.total + p.totalStock,
      value: acc.value + p.totalStock * Number(p.price || 0),
    }),
    { gudang: 0, display: 0, total: 0, value: 0 }
  );
  const info = [
    t('Dicetak: {d}', { d: printedAt() }),
    t('Filter: {f}', { f: filterInfo || t('semua barang') }),
    t('Jumlah barang: {n}', { n: num(products.length) }),
  ];
  const file = `${t('laporan-stok')}-${todayWib()}`;

  if (format === 'xlsx') {
    const columns = [
      { header: t('No'), width: 5, align: 'right' },
      { header: t('Kode'), width: 11 },
      { header: t('Nama barang'), width: 36, wrap: true },
      { header: t('Kategori'), width: 17 },
      { header: t('Harga jual'), width: 14, align: 'right', numFmt: '"Rp"#,##0' },
      { header: t('Stok gudang'), width: 11, align: 'right', numFmt: '#,##0' },
      { header: t('Stok display'), width: 11, align: 'right', numFmt: '#,##0' },
      { header: t('Total stok'), width: 10, align: 'right', numFmt: '#,##0' },
      { header: t('Batas menipis'), width: 11, align: 'right', numFmt: '#,##0' },
      { header: t('Nilai stok'), width: 16, align: 'right', numFmt: '"Rp"#,##0' },
      { header: t('Status'), width: 11 },
    ];
    const wb = newWorkbook();
    const ws = wb.addWorksheet(t('Stok barang'));
    const headerRow = info.length + 3;
    styleSheet(ws, { title, info, columns, headerRow });
    addDataRows(
      ws,
      columns,
      products.map((p, i) => [
        i + 1,
        p.sku,
        p.name,
        p.category,
        Number(p.price || 0),
        p.stockGudang,
        p.stockDisplay,
        p.totalStock,
        p.minStock,
        p.totalStock * Number(p.price || 0),
        stockStatus(p),
      ]),
      headerRow + 1
    );
    // baris total
    const tr = ws.getRow(headerRow + 1 + products.length);
    const totalCells = { 3: t('TOTAL'), 6: totals.gudang, 7: totals.display, 8: totals.total, 10: totals.value };
    columns.forEach((col, i) => {
      const c = tr.getCell(i + 1);
      if (totalCells[i + 1] !== undefined) c.value = totalCells[i + 1];
      if (col.numFmt) c.numFmt = col.numFmt;
      c.alignment = { horizontal: col.align || 'left' };
      c.font = { bold: true };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFDEFBF' } };
      c.border = { top: { style: 'thin', color: { argb: 'FFD9A204' } } };
    });
    await saveWorkbook(wb, `${file}.xlsx`);
    return;
  }

  const { doc, startY } = pdfDoc(title, info);
  pdfTable(
    doc,
    startY,
    [t('No'), t('Kode'), t('Nama barang'), t('Kategori'), t('Harga'), t('Gudang'), t('Display'), t('Total'), t('Nilai stok'), t('Status')],
    products.map((p, i) => [
      String(i + 1),
      p.sku,
      p.name,
      p.category,
      rupiah(p.price),
      num(p.stockGudang),
      num(p.stockDisplay),
      num(p.totalStock),
      rupiah(p.totalStock * Number(p.price || 0)),
      stockStatus(p),
    ]),
    {
      0: { cellWidth: 10, halign: 'right' },
      1: { cellWidth: 18 },
      2: { cellWidth: 'auto' },
      3: { cellWidth: 30 },
      4: { cellWidth: 26, halign: 'right' },
      5: { cellWidth: 21, halign: 'right' },
      6: { cellWidth: 17, halign: 'right' },
      7: { cellWidth: 15, halign: 'right' },
      8: { cellWidth: 30, halign: 'right' },
      9: { cellWidth: 20 },
    },
    ['', '', t('TOTAL'), '', '', num(totals.gudang), num(totals.display), num(totals.total), rupiah(totals.value), '']
  );
  doc.save(`${file}.pdf`);
}
