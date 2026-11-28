import { ALL_MAPPING_FIELDS } from './headerDetector.js';
import { isEmptyValue } from '../utils/validators.js';

/**
 * Extract up to `limit` non-empty sample values for a given column header.
 */
export function getColumnSamples(rows = [], header, limit = 4) {
  if (!header || !Array.isArray(rows)) return [];
  const samples = [];
  const seen = new Set();

  for (let i = 0; i < rows.length && samples.length < limit; i++) {
    const val = rows[i]?.[header];
    if (!isEmptyValue(val)) {
      const str = val instanceof Date ? val.toLocaleString() : String(val).trim();
      if (!seen.has(str)) {
        seen.add(str);
        samples.push(str);
      }
    }
  }
  return samples;
}

/**
 * Validate that all required fields are mapped and no column is mapped twice.
 *
 * @param {Record<string, string>} mappings
 * @param {string[]} availableHeaders
 * @returns {{ valid: boolean, errors: Record<string, string>, duplicateColumns: string[] }}
 */
export function validateColumnMappings(mappings = {}, availableHeaders = []) {
  const errors = {};
  const usedColumns = new Map();
  const duplicateColumns = [];

  for (const field of ALL_MAPPING_FIELDS) {
    const col = mappings[field.key];
    if (!col || !col.trim()) {
      if (field.required) {
        errors[field.key] = `Please select a column for ${field.label}.`;
      }
      continue;
    }

    if (availableHeaders.length > 0 && !availableHeaders.includes(col)) {
      errors[field.key] = `Selected column "${col}" does not exist in the current sheet.`;
      continue;
    }

    if (usedColumns.has(col)) {
      const otherField = usedColumns.get(col);
      errors[field.key] = `Column "${col}" is already mapped to ${otherField}.`;
      if (!duplicateColumns.includes(col)) {
        duplicateColumns.push(col);
      }
    } else {
      usedColumns.set(col, field.label);
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    duplicateColumns,
  };
}
