import * as XLSX from 'xlsx';

/**
 * Read a workbook from an ArrayBuffer in browser memory.
 * Preserves original cell values and dates where possible.
 *
 * @param {ArrayBuffer} arrayBuffer
 * @param {string} fileName
 */
export function parseWorkbookBuffer(arrayBuffer, fileName = 'upload.xlsx') {
  try {
    const workbook = XLSX.read(arrayBuffer, {
      type: 'array',
      cellDates: true,
      cellNF: false,
      cellText: false,
    });

    if (!workbook || !Array.isArray(workbook.SheetNames) || workbook.SheetNames.length === 0) {
      throw new Error(`No worksheets found in "${fileName}".`);
    }

    const sheets = {};
    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      if (!sheet) continue;
      sheets[sheetName] = extractSheetData(sheet, fileName, sheetName);
    }

    return {
      fileName,
      sheetNames: workbook.SheetNames,
      sheets,
    };
  } catch (err) {
    throw new Error(
      err?.message?.includes('No worksheets')
        ? err.message
        : `Failed to read "${fileName}". The file may be corrupted or not a valid Excel/CSV file.`
    );
  }
}

/**
 * Extract headers (in original column order) and row objects from a SheetJS worksheet.
 */
export function extractSheetData(sheet, fileName, sheetName) {
  // Use header: 1 to get raw 2D array so we preserve exact header order & row numbers
  const matrix = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: '',
    blankrows: false,
    raw: true,
  });

  if (!matrix || matrix.length === 0) {
    return { headers: [], rows: [], isEmpty: true };
  }

  // Find the most likely header row within the first 15 rows.
  // Skips single-cell college/department title banners above the actual table headers.
  let headerRowIdx = 0;
  let bestNonEmptyCount = -1;
  const scanLimit = Math.min(matrix.length, 15);

  for (let r = 0; r < scanLimit; r++) {
    const row = matrix[r] || [];
    const nonEmptyCount = row.filter(
      (cell) => cell !== null && cell !== undefined && String(cell).trim() !== ''
    ).length;
    if (nonEmptyCount > bestNonEmptyCount) {
      bestNonEmptyCount = nonEmptyCount;
      headerRowIdx = r;
    }
    // If we found a row with at least 3 non-empty cells and it's the first such row,
    // check if the next row has even more; otherwise stop early.
    if (nonEmptyCount >= 4) {
      break;
    }
  }

  if (bestNonEmptyCount <= 0) {
    return { headers: [], rows: [], isEmpty: true };
  }

  const rawHeaders = matrix[headerRowIdx];
  const seenHeaders = new Map();
  const headers = [];

  for (let colIdx = 0; colIdx < rawHeaders.length; colIdx++) {
    let h = rawHeaders[colIdx];
    h = h === null || h === undefined ? '' : String(h).trim();
    if (!h) {
      h = `Column_${colIdx + 1}`;
    }
    if (seenHeaders.has(h)) {
      const count = seenHeaders.get(h) + 1;
      seenHeaders.set(h, count);
      h = `${h} (${count})`;
    } else {
      seenHeaders.set(h, 1);
    }
    headers.push(h);
  }

  const rows = [];
  for (let r = headerRowIdx + 1; r < matrix.length; r++) {
    const rowArr = matrix[r];
    if (!rowArr || rowArr.every((cell) => cell === null || cell === undefined || String(cell).trim() === '')) {
      continue;
    }

    const data = {};
    for (let c = 0; c < headers.length; c++) {
      data[headers[c]] = c < rowArr.length ? rowArr[c] : '';
    }

    rows.push({
      rowNumber: r + 1, // 1-based Excel row number
      sourceFile: fileName,
      sourceSheet: sheetName,
      data,
    });
  }

  return {
    headers,
    rows,
    isEmpty: rows.length === 0,
  };
}
