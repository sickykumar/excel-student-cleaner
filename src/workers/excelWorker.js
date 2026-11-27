import { parseWorkbookBuffer } from '../services/excelReader.js';
import { detectColumnMappings } from '../services/headerDetector.js';
import { detectDuplicates } from '../services/duplicateDetector.js';

self.onmessage = (event) => {
  const { id, type, payload } = event.data;

  try {
    if (type === 'PARSE_FILE') {
      const { buffer, fileName } = payload;
      const parsed = parseWorkbookBuffer(buffer, fileName);
      self.postMessage({ id, ok: true, result: parsed });
      return;
    }

    if (type === 'DETECT_HEADERS') {
      const { headers } = payload;
      const detection = detectColumnMappings(headers);
      self.postMessage({ id, ok: true, result: detection });
      return;
    }

    if (type === 'DETECT_DUPLICATES') {
      const { rows, mappings, dateFormatPreference } = payload;
      const result = detectDuplicates(rows, mappings, dateFormatPreference);
      self.postMessage({ id, ok: true, result });
      return;
    }

    self.postMessage({ id, ok: false, error: `Unknown worker task: ${type}` });
  } catch (err) {
    self.postMessage({
      id,
      ok: false,
      error: err?.message || 'Worker processing failed.',
    });
  }
};
