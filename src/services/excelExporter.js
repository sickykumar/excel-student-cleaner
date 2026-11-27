import ExcelJS from 'exceljs';
import { RECORD_STATUS } from './duplicateDetector.js';
import { formatTimestamp } from '../utils/formatters.js';

const HEADER_FILL = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FF0F172A' },
};

const HEADER_FONT = {
  name: 'Calibri',
  size: 11,
  bold: true,
  color: { argb: 'FFFFFFFF' },
};

function styleHeaderRow(worksheet, colCount) {
  const headerRow = worksheet.getRow(1);
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.fill = HEADER_FILL;
    cell.font = HEADER_FONT;
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
    cell.border = {
      bottom: { style: 'thin', color: { argb: 'FF334155' } },
    };
  });

  // Freeze header row
  worksheet.views = [{ state: 'frozen', ySplit: 1 }];

  // Enable auto-filter
  if (colCount > 0) {
    worksheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: colCount },
    };
  }
}

function autoFitColumns(worksheet, headers, rowsData) {
  headers.forEach((header, idx) => {
    let maxLen = String(header).length;
    const sampleLimit = Math.min(rowsData.length, 200);
    for (let i = 0; i < sampleLimit; i++) {
      const val = rowsData[i]?.[idx];
      if (val !== null && val !== undefined) {
        const str = val instanceof Date ? val.toLocaleString() : String(val);
        if (str.length > maxLen) maxLen = str.length;
      }
    }
    worksheet.getColumn(idx + 1).width = Math.min(Math.max(maxLen + 4, 14), 48);
  });
}

/**
 * File 1: Clean_Student_Records.xlsx
 * Contains latest retained record for each duplicate group + all unique records,
 * preserving original column names, original column order, and original values.
 */
export async function generateCleanWorkbookBuffer(records, originalHeaders) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Smart Excel Student Cleaner';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Clean Student Records');
  sheet.addRow(originalHeaders);

  const retained = records.filter(
    (r) => r.status === RECORD_STATUS.UNIQUE || r.status === RECORD_STATUS.LATEST_RECORD
  );

  const rowsMatrix = [];
  for (const rec of retained) {
    const rowValues = originalHeaders.map((h) => rec.originalData?.[h] ?? '');
    rowsMatrix.push(rowValues);
    sheet.addRow(rowValues);
  }

  styleHeaderRow(sheet, originalHeaders.length);
  autoFitColumns(sheet, originalHeaders, rowsMatrix);

  return workbook.xlsx.writeBuffer();
}

/**
 * File 2: Duplicate_Student_Records.xlsx
 * Contains older duplicate records with original row numbers, duplicate group IDs,
 * reason for removal, and latest retained record reference.
 */
export async function generateDuplicateWorkbookBuffer(records, originalHeaders) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Smart Excel Student Cleaner';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Duplicate Records');
  const exportHeaders = [
    'Original Row #',
    'Duplicate Group ID',
    'Latest Retained Row #',
    'Reason for Removal',
    ...originalHeaders,
  ];
  sheet.addRow(exportHeaders);

  const duplicates = records.filter((r) => r.status === RECORD_STATUS.DUPLICATE);
  const rowsMatrix = [];

  for (const rec of duplicates) {
    const rowValues = [
      rec.rowNumber,
      rec.duplicateGroupId || '',
      rec.latestRecordRowNumber ?? '',
      rec.reviewReason || 'Older duplicate record',
      ...originalHeaders.map((h) => rec.originalData?.[h] ?? ''),
    ];
    rowsMatrix.push(rowValues);
    const addedRow = sheet.addRow(rowValues);
    addedRow.eachCell((cell) => {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFFEF2F2' },
      };
    });
  }

  styleHeaderRow(sheet, exportHeaders.length);
  autoFitColumns(sheet, exportHeaders, rowsMatrix);

  return workbook.xlsx.writeBuffer();
}

/**
 * File 3: Processing_Report.xlsx
 * Summary report of counts, processing timestamp, and review items.
 */
export async function generateProcessingReportBuffer(summary, records) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Smart Excel Student Cleaner';
  workbook.created = new Date();

  const summarySheet = workbook.addWorksheet('Processing Summary');
  const summaryHeaders = ['Metric', 'Value'];
  summarySheet.addRow(summaryHeaders);

  const now = new Date().toLocaleString();
  const metricRows = [
    ['Processing Date & Time', now],
    ['Total Uploaded Records', summary.totalRecords],
    ['Total Unique Students', summary.uniqueStudents],
    ['Duplicate Groups Detected', summary.duplicateGroups],
    ['Records Retained (Clean Output)', summary.recordsToKeep],
    ['Older Duplicate Records Removed', summary.recordsToRemove],
    ['Records Requiring Manual Review', summary.needsReviewRecords],
    ['Invalid / Incomplete Records', summary.invalidRecords],
    ['Privacy Mode', '100% Client-Side Browser Processing (No Server Upload)'],
  ];

  metricRows.forEach((r) => summarySheet.addRow(r));
  styleHeaderRow(summarySheet, 2);
  autoFitColumns(summarySheet, summaryHeaders, metricRows);

  // Add a second tab for Manual Review / Invalid items if any exist
  const flagged = records.filter(
    (r) => r.status === RECORD_STATUS.NEEDS_REVIEW || r.status === RECORD_STATUS.INVALID_DATA
  );

  if (flagged.length > 0) {
    const reviewSheet = workbook.addWorksheet('Flagged Records');
    const reviewHeaders = [
      'Original Row #',
      'Status',
      'Duplicate Group ID',
      'Roll Number',
      'Student Name',
      'Department',
      'Parsed Timestamp',
      'Reason',
    ];
    reviewSheet.addRow(reviewHeaders);

    const flaggedMatrix = flagged.map((rec) => [
      rec.rowNumber,
      rec.status,
      rec.duplicateGroupId || '-',
      rec.rollNumber || '-',
      rec.studentName || '-',
      rec.department || '-',
      rec.timestamp?.valid ? formatTimestamp(rec.timestamp.ms, rec.timestamp.isTimeOnly) : 'Invalid / Missing',
      rec.reviewReason || '-',
    ]);

    flaggedMatrix.forEach((r) => reviewSheet.addRow(r));
    styleHeaderRow(reviewSheet, reviewHeaders.length);
    autoFitColumns(reviewSheet, reviewHeaders, flaggedMatrix);
  }

  return workbook.xlsx.writeBuffer();
}

/**
 * Trigger a browser download from an ArrayBuffer and return the Blob URL
 * so the caller can track & revoke it cleanly.
 */
export function triggerExcelDownload(buffer, fileName) {
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return url;
}
