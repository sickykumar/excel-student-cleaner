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
 * Safely normalize Roll Number for composite key matching.
 * Trims whitespace, collapses internal whitespace, and uppercases.
 */
export function normalizeRollNumber(value) {
  if (isEmptyValue(value)) return '';
  return String(value).trim().replace(/\s+/g, ' ').toUpperCase();
}

/**
 * Safely normalize Department for composite key matching.
 * Trims whitespace, collapses internal whitespace, and uppercases.
 */
export function normalizeDepartment(value) {
  if (isEmptyValue(value)) return '';
  return String(value).trim().replace(/\s+/g, ' ').toUpperCase();
}
