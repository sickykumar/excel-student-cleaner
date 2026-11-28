import React, { useState, useMemo, useEffect } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ArrowRight,
  ArrowLeft,
  CalendarClock,
  Columns3,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { ALL_MAPPING_FIELDS } from '../services/headerDetector.js';
import { getColumnSamples, validateColumnMappings } from '../services/columnMapper.js';
import { detectAmbiguousDates } from '../services/timestampParser.js';

export function ColumnMapping() {
  const {
    activeHeaders,
    activeRows,
    detectionResult,
    confirmedMappings,
    dateFormatPreference,
    setDateFormatPreference,
    runDuplicateDetection,
    setActivePage,
  } = useApp();

  const [localMappings, setLocalMappings] = useState(confirmedMappings);

  useEffect(() => {
    setLocalMappings(confirmedMappings);
  }, [confirmedMappings]);

  const rawRowsOnly = useMemo(() => activeRows.map((r) => r.data), [activeRows]);

  const validation = useMemo(
    () => validateColumnMappings(localMappings, activeHeaders),
    [localMappings, activeHeaders]
  );

  const ambiguityCheck = useMemo(() => {
    if (!localMappings.updatedAt) return { hasAmbiguous: false, ambiguousCount: 0, samples: [] };
    const sampleVals = rawRowsOnly.slice(0, 200).map((r) => r[localMappings.updatedAt]);
    return detectAmbiguousDates(sampleVals);
  }, [rawRowsOnly, localMappings.updatedAt]);

  const handleFieldChange = (fieldKey, columnName) => {
    setLocalMappings((prev) => ({
      ...prev,
      [fieldKey]: columnName,
    }));
  };

  if (activeHeaders.length === 0) {
    return (
      <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          No worksheet loaded yet. Please upload an Excel or CSV file first.
        </p>
        <button
          type="button"
          onClick={() => setActivePage('upload')}
          className="mt-4 px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold cursor-pointer"
        >
          Go to Upload
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
            <Columns3 className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            Step 2: Match Columns (Only Duplicate Rows Will Be Removed)
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Select which columns hold University Roll Number (primary key), Name, Department, and Updated Time. Every column in your Excel file is preserved in the output.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActivePage('upload')}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Choose File
        </button>
      </div>

      {detectionResult?.requiresManualReview && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="text-sm text-amber-900 dark:text-amber-200">
            <p className="font-semibold">Manual verification recommended</p>
            <p className="mt-0.5 text-xs opacity-90">
              One or more headers had low confidence or multiple close matches. Please review the dropdowns and sample values below before continuing.
            </p>
          </div>
        </div>
      )}

      {/* Mapping Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {ALL_MAPPING_FIELDS.map((field) => {
          const selectedCol = localMappings[field.key] || '';
          const detail = detectionResult?.details?.[field.key];
          const fieldError = validation.errors[field.key];
          const samples = getColumnSamples(rawRowsOnly, selectedCol, 4);

          const isConfident =
            !fieldError &&
            selectedCol &&
            detail?.status === 'CONFIDENT' &&
            detail?.column === selectedCol;

          return (
            <div
              key={field.key}
              className={`p-5 rounded-2xl bg-white dark:bg-slate-900 border transition-all shadow-sm ${
                fieldError
                  ? 'border-rose-300 dark:border-rose-800 ring-1 ring-rose-500/20'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{field.label}</h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{field.description}</p>
                </div>

                {fieldError ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300">
                    <XCircle className="w-3.5 h-3.5" />
                    Action Needed
                  </span>
                ) : isConfident ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {detail.confidence}% Match
                  </span>
                ) : !field.required && !selectedCol ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    Optional
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Mapped
                  </span>
                )}
              </div>

              <div className="mt-4">
                <label
                  htmlFor={`map-${field.key}`}
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5"
                >
                  Excel Column
                </label>
                <select
                  id={`map-${field.key}`}
                  value={selectedCol}
                  onChange={(e) => handleFieldChange(field.key, e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">{field.required ? '-- Select a column --' : '-- None (Optional) --'}</option>
                  {activeHeaders.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
                {fieldError && (
                  <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                    {fieldError}
                  </p>
                )}
              </div>

              {/* Sample values */}
              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Sample Values
                </span>
                {samples.length > 0 ? (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {samples.map((s, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-mono text-slate-700 dark:text-slate-300 max-w-[200px] truncate"
                        title={s}
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-slate-400 italic">No non-empty sample values</p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Date Format Ambiguity Control */}
      <div
        className={`p-5 rounded-2xl border ${
          ambiguityCheck.hasAmbiguous && dateFormatPreference === 'AUTO'
            ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800'
            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CalendarClock className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                Date Format Disambiguation
              </h4>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                {ambiguityCheck.hasAmbiguous
                  ? `Detected ${ambiguityCheck.ambiguousCount} ambiguous date(s) (e.g. ${ambiguityCheck.samples.join(', ')}). Select DD/MM/YYYY or MM/DD/YYYY so they are not flagged for manual review.`
                  : 'ISO dates and Excel serial dates are parsed automatically. Choose a slash-date format if your sheet uses DD/MM/YYYY or MM/DD/YYYY.'}
              </p>
            </div>
          </div>

          <select
            value={dateFormatPreference}
            onChange={(e) => setDateFormatPreference(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 shrink-0"
          >
            <option value="AUTO">Auto-Detect (Flag Ambiguous)</option>
            <option value="DD/MM/YYYY">DD/MM/YYYY (Day First)</option>
            <option value="MM/DD/YYYY">MM/DD/YYYY (Month First)</option>
          </select>
        </div>
      </div>

      <div className="flex items-center justify-between pt-2">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          All {activeHeaders.length} original columns will be preserved in the clean export.
        </p>

        <button
          type="button"
          disabled={!validation.valid}
          onClick={() => runDuplicateDetection(localMappings, dateFormatPreference)}
          className={`inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold transition-all ${
            validation.valid
              ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-lg shadow-emerald-500/25 cursor-pointer'
              : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed'
          }`}
        >
          CONFIRM COLUMN MAPPING & CONTINUE
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
