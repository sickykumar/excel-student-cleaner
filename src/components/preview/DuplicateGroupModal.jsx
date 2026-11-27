import React from 'react';
import { X, Check, Trash2, RotateCcw, AlertTriangle } from 'lucide-react';
import { StatusBadge, getRowHighlightClass } from '../common/StatusBadge.jsx';
import { formatTimestamp, formatCellValue } from '../../utils/formatters.js';

export function DuplicateGroupModal({ group, headers, onAction, onClose }) {
  if (!group) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-sm">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono text-xs font-bold text-slate-700 dark:text-slate-200">
                {group.groupId}
              </span>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Roll: {group.rollNumber} • Dept: {group.department}
              </h3>
            </div>
            {group.reason && (
              <p className="mt-1.5 text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1.5 font-medium">
                <AlertTriangle className="w-3.5 h-3.5" />
                {group.reason}
              </p>
            )}
            {group.differences?.length > 0 && (
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Differing columns:{' '}
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {group.differences.join(', ')}
                </span>
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Close group inspector"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-5 space-y-4">
          {group.records.map((rec) => (
            <div
              key={rec.id}
              className={`p-4 rounded-xl border border-slate-200 dark:border-slate-800 ${getRowHighlightClass(
                rec.status
              )}`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200/70 dark:border-slate-700/60">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-200">
                    Excel Row #{rec.rowNumber}
                  </span>
                  <StatusBadge status={rec.status} />
                  <span className="text-xs text-slate-600 dark:text-slate-300">
                    Timestamp:{' '}
                    <span className="font-semibold">
                      {rec.timestamp?.valid
                        ? formatTimestamp(rec.timestamp.ms, rec.timestamp.isTimeOnly)
                        : rec.timestamp?.reason || 'Invalid / Missing'}
                    </span>
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onAction(rec.id, 'KEEP')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Keep
                  </button>
                  <button
                    type="button"
                    onClick={() => onAction(rec.id, 'REMOVE')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                  {rec.manualAction && (
                    <button
                      type="button"
                      onClick={() => onAction(rec.id, 'AUTO')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Auto
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                {headers.map((h) => {
                  const isDiff = group.differences?.includes(h);
                  return (
                    <div
                      key={h}
                      className={`p-2 rounded-lg ${
                        isDiff
                          ? 'bg-white/80 dark:bg-slate-900/80 ring-1 ring-amber-400/60'
                          : 'bg-white/40 dark:bg-slate-900/40'
                      }`}
                    >
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                        {h}
                      </div>
                      <div className="mt-0.5 text-xs font-medium text-slate-900 dark:text-slate-100 wrap-break-word">
                        {formatCellValue(rec.originalData?.[h]) || '—'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
