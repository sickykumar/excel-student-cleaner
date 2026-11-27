import { isEmptyValue } from '../utils/validators.js';

/**
 * Parse a 12h or 24h time string into { hours, minutes, seconds, ms }.
 * Returns null if invalid.
 */
function parseTimePart(timeStr) {
  if (!timeStr) return { hours: 0, minutes: 0, seconds: 0, ms: 0 };
  const cleaned = timeStr.trim().toUpperCase();
  const match = cleaned.match(/^(\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?\s*(AM|PM)?$/);
  if (!match) return null;

  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const seconds = match[3] ? parseInt(match[3], 10) : 0;
  const ms = match[4] ? parseInt(match[4].padEnd(3, '0'), 10) : 0;
  const meridiem = match[5];

  if (minutes > 59 || seconds > 59) return null;

  if (meridiem) {
    if (hours < 1 || hours > 12) return null;
    if (meridiem === 'AM' && hours === 12) hours = 0;
    if (meridiem === 'PM' && hours < 12) hours += 12;
  } else {
    if (hours > 23) return null;
  }

  return { hours, minutes, seconds, ms };
}

function isValidCalendarDate(year, month, day) {
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

/**
 * Convert Excel serial date number to UTC epoch milliseconds.
 * Accounts for Excel's 1900 leap year bug (serial 60 = Feb 29, 1900).
 */
export function excelSerialToMs(serial) {
  if (typeof serial !== 'number' || !Number.isFinite(serial) || serial < 0) {
    return null;
  }
  // Time-only serial (0 <= serial < 1)
  if (serial < 1) {
    return Math.round(serial * 86400000);
  }
  const adjustedSerial = serial < 60 ? serial + 1 : serial;
  const epochUtc = Date.UTC(1899, 11, 30);
  return Math.round(epochUtc + adjustedSerial * 86400000);
}

/**
 * Parse any supported timestamp value into a structured result:
 * {
 *   valid: boolean,
 *   ms: number | null,
 *   ambiguous: boolean,
 *   isTimeOnly: boolean,
 *   reason: string | null
 * }
 *
 * @param {any} rawValue
 * @param {'AUTO' | 'DD/MM/YYYY' | 'MM/DD/YYYY'} dateFormatPreference
 */
export function parseTimestamp(rawValue, dateFormatPreference = 'AUTO') {
  if (isEmptyValue(rawValue)) {
    return { valid: false, ms: null, ambiguous: false, isTimeOnly: false, reason: 'Missing timestamp' };
  }

  // 1. JavaScript Date object
  if (rawValue instanceof Date) {
    const ms = rawValue.getTime();
    if (Number.isNaN(ms)) {
      return { valid: false, ms: null, ambiguous: false, isTimeOnly: false, reason: 'Invalid Date object' };
    }
    return { valid: true, ms, ambiguous: false, isTimeOnly: false, reason: null };
  }

  // 2. Excel serial number
  if (typeof rawValue === 'number') {
    const ms = excelSerialToMs(rawValue);
    if (ms === null) {
      return { valid: false, ms: null, ambiguous: false, isTimeOnly: false, reason: 'Invalid Excel serial number' };
    }
    return { valid: true, ms, ambiguous: false, isTimeOnly: rawValue < 1, reason: null };
  }

  const str = String(rawValue).trim();

  // Numeric string representing Excel serial (e.g. "45321.5")
  if (/^\d{4,6}(\.\d+)?$/.test(str)) {
    const num = Number(str);
    const ms = excelSerialToMs(num);
    if (ms !== null) {
      return { valid: true, ms, ambiguous: false, isTimeOnly: false, reason: null };
    }
  }

  // 3. Time-only string (e.g. "10:00 AM", "14:30:00")
  const timeOnly = parseTimePart(str);
  if (timeOnly) {
    const ms = Date.UTC(1970, 0, 1, timeOnly.hours, timeOnly.minutes, timeOnly.seconds, timeOnly.ms);
    return { valid: true, ms, ambiguous: false, isTimeOnly: true, reason: null };
  }

  // 4. ISO 8601 / YYYY-MM-DD[T| ]HH:mm[:ss][Z|offset]
  const isoMatch = str.match(
    /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s](\d{1,2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:\s*(?:AM|PM))?))?(Z|[+-]\d{2}:?\d{2})?$/i
  );
  if (isoMatch) {
    const year = parseInt(isoMatch[1], 10);
    const month = parseInt(isoMatch[2], 10);
    const day = parseInt(isoMatch[3], 10);
    if (!isValidCalendarDate(year, month, day)) {
      return { valid: false, ms: null, ambiguous: false, isTimeOnly: false, reason: 'Invalid calendar date' };
    }
    if (isoMatch[5]) {
      const parsed = Date.parse(str);
      if (!Number.isNaN(parsed)) {
        return { valid: true, ms: parsed, ambiguous: false, isTimeOnly: false, reason: null };
      }
    }
    const time = parseTimePart(isoMatch[4]);
    if (!time) {
      return { valid: false, ms: null, ambiguous: false, isTimeOnly: false, reason: 'Invalid time portion' };
    }
    const ms = Date.UTC(year, month - 1, day, time.hours, time.minutes, time.seconds, time.ms);
    return { valid: true, ms, ambiguous: false, isTimeOnly: false, reason: null };
  }

  // 5. Slash or dash separated: DD/MM/YYYY or MM/DD/YYYY (with optional time)
  const dmyMatch = str.match(
    /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:[T\s,]+(\d{1,2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:\s*(?:AM|PM))?))?$/i
  );
  if (dmyMatch) {
    const part1 = parseInt(dmyMatch[1], 10);
    const part2 = parseInt(dmyMatch[2], 10);
    const year = parseInt(dmyMatch[3], 10);
    const time = parseTimePart(dmyMatch[4]);
    if (!time) {
      return { valid: false, ms: null, ambiguous: false, isTimeOnly: false, reason: 'Invalid time portion' };
    }

    let day;
    let month;

    if (part1 > 12 && part2 <= 12) {
      // Must be DD/MM/YYYY
      day = part1;
      month = part2;
    } else if (part2 > 12 && part1 <= 12) {
      // Must be MM/DD/YYYY
      month = part1;
      day = part2;
    } else if (part1 <= 12 && part2 <= 12) {
      if (part1 === part2) {
        day = part1;
        month = part2;
      } else if (dateFormatPreference === 'DD/MM/YYYY') {
        day = part1;
        month = part2;
      } else if (dateFormatPreference === 'MM/DD/YYYY') {
        month = part1;
        day = part2;
      } else {
        return {
          valid: false,
          ms: null,
          ambiguous: true,
          isTimeOnly: false,
          reason: `Ambiguous date "${str}" — select DD/MM/YYYY or MM/DD/YYYY format`,
        };
      }
    } else {
      return { valid: false, ms: null, ambiguous: false, isTimeOnly: false, reason: 'Invalid day/month values' };
    }

    if (!isValidCalendarDate(year, month, day)) {
      return { valid: false, ms: null, ambiguous: false, isTimeOnly: false, reason: 'Invalid calendar date' };
    }

    const ms = Date.UTC(year, month - 1, day, time.hours, time.minutes, time.seconds, time.ms);
    return { valid: true, ms, ambiguous: false, isTimeOnly: false, reason: null };
  }

  // 6. Named month formats (e.g. "14 Feb 2025 10:30 AM", "Feb 14, 2025 10:30")
  if (/[a-zA-Z]{3,}/.test(str)) {
    const parsed = Date.parse(str);
    if (!Number.isNaN(parsed)) {
      return { valid: true, ms: parsed, ambiguous: false, isTimeOnly: false, reason: null };
    }
  }

  return { valid: false, ms: null, ambiguous: false, isTimeOnly: false, reason: `Unrecognized timestamp "${str}"` };
}

/**
 * Scan sample timestamp values to detect if any are ambiguous under AUTO mode.
 */
export function detectAmbiguousDates(values) {
  let ambiguousCount = 0;
  const samples = [];
  for (const val of values) {
    const res = parseTimestamp(val, 'AUTO');
    if (res.ambiguous) {
      ambiguousCount++;
      if (samples.length < 3) samples.push(String(val));
    }
  }
  return { hasAmbiguous: ambiguousCount > 0, ambiguousCount, samples };
}
