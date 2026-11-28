export const ALLOWED_EXTENSIONS = ['.xlsx', '.xls', '.csv'];
export const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB
export const LARGE_FILE_WARNING_BYTES = 15 * 1024 * 1024; // 15 MB

export function getFileExtension(fileName = '') {
  const idx = fileName.lastIndexOf('.');
  return idx >= 0 ? fileName.slice(idx).toLowerCase() : '';
}

export function validateUploadFile(file) {
  if (!file) {
    return { valid: false, error: 'No file provided.' };
  }

  const ext = getFileExtension(file.name);
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    return {
      valid: false,
      error: `Unsupported file format "${ext || 'unknown'}". Please upload .xlsx, .xls, or .csv files.`,
    };
  }

  if (file.size === 0) {
    return {
      valid: false,
      error: `File "${file.name}" is empty (0 bytes).`,
    };
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `File "${file.name}" exceeds the 50 MB browser safety limit.`,
    };
  }

  const warning =
    file.size > LARGE_FILE_WARNING_BYTES
      ? `Large file (${(file.size / (1024 * 1024)).toFixed(1)} MB) — processing may take a few seconds.`
      : null;

  return { valid: true, error: null, warning };
}

export function isEmptyValue(value) {
  if (value === null || value === undefined) return true;
  if (typeof value === 'string' && value.trim() === '') return true;
  return false;
}

/**
 * Strip invisible Unicode spaces (NBSP, zero-width) and trim.
 */
function cleanText(value) {
  return String(value)
    .replace(/[\u00A0\u200B-\u200D\uFEFF]/g, ' ')
    .trim();
}

/**
 * Safely normalize Roll Number for composite key matching.
 * Handles spaces, hyphens, slashes, dots, underscores, and leading zeros on numeric IDs
 * (e.g. "22-0101", "22/0101", " 220101 ", "0220101" -> "220101") while preserving original cell values for export.
 */
export function normalizeRollNumber(value) {
  if (isEmptyValue(value)) return '';
  let str = cleanText(value).toUpperCase();
  // Remove common roll-number separators students type inconsistently
  str = str.replace(/[\s\-_/.]+/g, '');
  // Strip leading zeros on purely numeric roll numbers (e.g. "00220101" -> "220101")
  if (/^0+\d+$/.test(str)) {
    str = str.replace(/^0+/, '');
  }
  return str;
}

/**
 * Safely normalize Department for composite key matching.
 * Handles dots/punctuation/extra spaces (e.g. "C.S.E." -> "CSE", "cs & e" -> "CS E").
 */
export function normalizeDepartment(value) {
  if (isEmptyValue(value)) return '';
  return cleanText(value)
    .toUpperCase()
    .replace(/\./g, '')
    .replace(/[&/\\-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Normalize Student Name for secondary similarity checks.
 */
export function normalizeName(value) {
  if (isEmptyValue(value)) return '';
  return cleanText(value)
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
