import React from 'react';
import { RECORD_STATUS } from '../../services/duplicateDetector.js';

const STATUS_META = {
  [RECORD_STATUS.LATEST_RECORD]: {
    label: 'Latest Retained',
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800',
    row: 'bg-emerald-50/70 hover:bg-emerald-100/70 dark:bg-emerald-950/25 dark:hover:bg-emerald-950/40 border-l-4 border-l-emerald-500',
  },
  [RECORD_STATUS.DUPLICATE]: {
    label: 'Duplicate (Remove)',
    badge: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800',
    row: 'bg-rose-50/70 hover:bg-rose-100/70 dark:bg-rose-950/25 dark:hover:bg-rose-950/40 border-l-4 border-l-rose-500',
  },
  [RECORD_STATUS.UNIQUE]: {
    label: 'Unique Student',
    badge: 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/70 dark:text-blue-300 dark:border-blue-800',
    row: 'bg-blue-50/60 hover:bg-blue-100/60 dark:bg-blue-950/20 dark:hover:bg-blue-950/35 border-l-4 border-l-blue-500',
  },
  [RECORD_STATUS.NEEDS_REVIEW]: {
    label: 'Needs Review',
    badge: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800',
    row: 'bg-amber-50/80 hover:bg-amber-100/80 dark:bg-amber-950/30 dark:hover:bg-amber-950/45 border-l-4 border-l-amber-500',
  },
  [RECORD_STATUS.INVALID_DATA]: {
    label: 'Invalid Data',
    badge: 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800',
    row: 'bg-amber-50/60 hover:bg-amber-100/60 dark:bg-amber-950/25 dark:hover:bg-amber-950/40 border-l-4 border-l-amber-500',
  },
};

export function getRowHighlightClass(status) {
  return STATUS_META[status]?.row || '';
}

export function StatusBadge({ status }) {
  const meta = STATUS_META[status] || {
    label: status || 'Unknown',
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${meta.badge}`}
    >
      {meta.label}
    </span>
  );
}
