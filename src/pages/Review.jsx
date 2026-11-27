import React from 'react';
import { AlertTriangle, CheckCircle2, ArrowRight, Check, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { RECORD_STATUS } from '../services/duplicateDetector.js';
import { StatusBadge, getRowHighlightClass } from '../components/common/StatusBadge.jsx';
import { formatTimestamp, formatCellValue } from '../utils/formatters.js';

export function Review() {
  const { processingResult, handleManualRecordAction, setActivePage } = useApp();

  if (!processingResult) {
    return (
      <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
        <p className="text-sm text-slate-600 dark:text-slate-400">No dataset loaded.</p>
      </div>
    );
  }

  const flaggedGroups = processingResult.duplicateGroups.filter((g) => g.needsReview);
  const invalidRecords = processingResult.records.filter(
    (r) => r.status === RECORD_STATUS.INVALID_DATA
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
            <AlertTriangle className="w-6 h-6 text-amber-500" />
            Manual Review Queue
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Resolve equal timestamps, missing/invalid dates, or incomplete Roll Number / Department rows.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActivePage('results')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-sm font-semibold shadow-md cursor-pointer"
        >
          Proceed to Export
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {flaggedGroups.length === 0 && invalidRecords.length === 0 ? (
        <div className="p-10 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
            All Conflicts Resolved
          </h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            There are no ambiguous timestamps or incomplete records requiring manual review.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {flaggedGroups.map((group) => (
            <div
              key={group.groupId}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800/80 shadow-sm space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-lg bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 font-mono text-xs font-bold">
                      {group.groupId}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Roll: {group.rollNumber} • Dept: {group.department}
                    </h3>
                  </div>
                  <p className="mt-1 text-xs text-amber-700 dark:text-amber-400 font-medium">
                    {group.reason}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {group.records.map((rec) => (
                  <div
                    key={rec.id}
                    className={`p-4 rounded-xl border border-slate-200 dark:border-slate-800 ${getRowHighlightClass(
                      rec.status
                    )}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold">Row #{rec.rowNumber}</span>
                      <StatusBadge status={rec.status} />
                    </div>
                    <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">
                      {rec.studentName || 'Unnamed Student'}
                    </p>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                      Timestamp:{' '}
                      {rec.timestamp?.valid
                        ? formatTimestamp(rec.timestamp.ms, rec.timestamp.isTimeOnly)
                        : `${formatCellValue(rec.rawTimestamp) || 'Empty'} (${rec.timestamp?.reason})`}
                    </p>
                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleManualRecordAction(rec.id, 'KEEP')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Keep This Record
                      </button>
                      <button
                        type="button"
                        onClick={() => handleManualRecordAction(rec.id, 'REMOVE')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}

          {invalidRecords.length > 0 && (
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
                Incomplete Records ({invalidRecords.length})
              </h3>
              <div className="space-y-2">
                {invalidRecords.map((rec) => (
                  <div
                    key={rec.id}
                    className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex items-center justify-between text-xs"
                  >
                    <span>
                      <strong className="font-mono">Row #{rec.rowNumber}</strong> —{' '}
                      {rec.studentName || 'Unknown'} ({rec.reviewReason})
                    </span>
                    <StatusBadge status={rec.status} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
