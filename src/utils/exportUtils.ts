import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { CompanyProfile } from '../types/attendance';

export type ExportFormat = 'pdf' | 'word' | 'excel';

export interface ExportTablePayload {
  filenameBase: string;
  title: string;
  subtitle?: string;
  headers: string[];
  rows: (string | number)[][];
  companyProfile?: CompanyProfile;
  orientation?: 'portrait' | 'landscape';
}

const escapeHtml = (value: string | number): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const triggerBlobDownload = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const exportTableToPDF = (payload: ExportTablePayload): void => {
  const orientation = payload.orientation || (payload.headers.length > 7 ? 'landscape' : 'portrait');
  const doc = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const nowStr = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  let startY = 16;

  if (payload.companyProfile) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(payload.companyProfile.companyName.toUpperCase(), 14, startY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `${payload.companyProfile.address} | Telp: ${payload.companyProfile.phone} | ${payload.companyProfile.website}`,
      14,
      startY + 5
    );

    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.5);
    doc.line(14, startY + 8, pageWidth - 14, startY + 8);
    startY += 15;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(payload.title.toUpperCase(), 14, startY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  const subText = payload.subtitle
    ? `${payload.subtitle}  •  Dicetak: ${nowStr}`
    : `Dicetak: ${nowStr}`;
  doc.text(subText, 14, startY + 5);

  autoTable(doc, {
    startY: startY + 9,
    head: [payload.headers],
    body: payload.rows.map((r) => r.map((c) => String(c ?? '-'))),
    theme: 'grid',
    styles: {
      fontSize: payload.headers.length > 10 ? 7 : 8,
      cellPadding: 2.2,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    margin: { left: 14, right: 14, bottom: 16 },
    didDrawPage: (data) => {
      doc.setFontSize(7.5);
      doc.setTextColor(148, 163, 184);
      doc.text(
        `Halaman ${data.pageNumber} — ${payload.companyProfile?.appBrandName || 'SIPRES Enterprise'}`,
        pageWidth / 2,
        pageHeight - 8,
        { align: 'center' }
      );
    },
  });

  doc.save(`${payload.filenameBase}.pdf`);
};

export const exportTableToWord = (payload: ExportTablePayload): void => {
  const nowStr = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const headerHtml = payload.companyProfile
    ? `
      <div style="border-bottom: 2px solid #0f172a; padding-bottom: 8px; margin-bottom: 14px;">
        <div style="font-size: 15pt; font-weight: bold; color: #0f172a; text-transform: uppercase;">
          ${escapeHtml(payload.companyProfile.companyName)}
        </div>
        <div style="font-size: 9pt; color: #475569; margin-top: 2px;">
          ${escapeHtml(payload.companyProfile.address)} | Telp: ${escapeHtml(payload.companyProfile.phone)} | ${escapeHtml(payload.companyProfile.website)}
        </div>
      </div>
    `
    : '';

  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(payload.title)}</title>
  <style>
    @page { size: ${payload.orientation === 'landscape' || payload.headers.length > 7 ? 'A4 landscape' : 'A4 portrait'}; margin: 15mm; }
    body { font-family: Calibri, Arial, sans-serif; font-size: 10pt; color: #0f172a; }
    h1 { font-size: 13pt; margin: 0 0 4px 0; text-transform: uppercase; }
    .meta { font-size: 9pt; color: #475569; margin-bottom: 12px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th { background-color: #1e293b; color: #ffffff; font-weight: bold; text-align: left; padding: 6px 8px; border: 1px solid #cbd5e1; font-size: 9pt; }
    td { padding: 5px 8px; border: 1px solid #cbd5e1; font-size: 9pt; vertical-align: top; }
    tr:nth-child(even) td { background-color: #f8fafc; }
  </style>
</head>
<body>
  ${headerHtml}
  <h1>${escapeHtml(payload.title)}</h1>
  <div class="meta">${payload.subtitle ? `${escapeHtml(payload.subtitle)} &bull; ` : ''}Tanggal Ekspor: ${escapeHtml(nowStr)}</div>
  <table>
    <thead>
      <tr>${payload.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr>
    </thead>
    <tbody>
      ${payload.rows
        .map(
          (row) =>
            `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`
        )
        .join('')}
    </tbody>
  </table>
</body>
</html>`;

  const blob = new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' });
  triggerBlobDownload(blob, `${payload.filenameBase}.doc`);
};

export const exportTableToExcel = (payload: ExportTablePayload): void => {
  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:x="urn:schemas-microsoft-com:office:excel"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <style>
    table { border-collapse: collapse; font-family: Calibri, Arial, sans-serif; font-size: 10pt; }
    th { background-color: #1e293b; color: #ffffff; font-weight: bold; border: 1px solid #94a3b8; padding: 6px 10px; }
    td { border: 1px solid #cbd5e1; padding: 5px 8px; mso-number-format:"\\@"; }
  </style>
</head>
<body>
  <table>
    <thead>
      <tr>
        <th colspan="${payload.headers.length}" style="background-color:#f1f5f9;color:#0f172a;text-align:left;font-size:12pt;">
          ${escapeHtml(payload.title)}
        </th>
      </tr>
      ${
        payload.subtitle
          ? `<tr><td colspan="${payload.headers.length}" style="color:#475569;font-size:9pt;">${escapeHtml(payload.subtitle)}</td></tr>`
          : ''
      }
      <tr>${payload.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr>
    </thead>
    <tbody>
      ${payload.rows
        .map(
          (row) =>
            `<tr>${row
              .map((cell) => {
                const isNum = typeof cell === 'number';
                return `<td style="${isNum ? 'mso-number-format:0;' : 'mso-number-format:\\"@\\";'}">${escapeHtml(cell)}</td>`;
              })
              .join('')}</tr>`
        )
        .join('')}
    </tbody>
  </table>
</body>
</html>`;

  const blob = new Blob(['\ufeff', html], { type: 'application/vnd.ms-excel;charset=utf-8' });
  triggerBlobDownload(blob, `${payload.filenameBase}.xls`);
};

export const runExportFormat = (
  format: ExportFormat,
  payload: ExportTablePayload
): void => {
  if (format === 'pdf') {
    exportTableToPDF(payload);
  } else if (format === 'word') {
    exportTableToWord(payload);
  } else {
    exportTableToExcel(payload);
  }
};
