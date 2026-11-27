export function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function formatNumber(num) {
  if (!Number.isFinite(num)) return '0';
  return new Intl.NumberFormat().format(num);
}

export function formatTimestamp(ms, isTimeOnly = false) {
  if (!Number.isFinite(ms)) return 'Invalid / Missing';
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return 'Invalid / Missing';

  if (isTimeOnly) {
    return date.toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      timeZone: 'UTC',
    });
  }

  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function formatCellValue(value) {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? '' : value.toLocaleString();
  }
  return String(value);
}
