import React, { useState, useMemo } from 'react';
import {
  Download,
  FileWarning,
  FileBarChart2,
  CheckCircle2,
  Loader2,
  Columns3,
  RotateCcw,
  Search,
  Check,
  Trash2,
  Eye,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { RECORD_STATUS } from '../services/duplicateDetector.js';
import {
  generateCleanWorkbookBuffer,
  generateDuplicateWorkbookBuffer,
  generateProcessingReportBuffer,
  triggerExcelDownload,
} from '../services/excelExporter.js';
import { registerBlobUrl, revokeBlobUrl } from '../services/cleanupService.js';
import { StatusBadge, getRowHighlightClass } from '../components/common/StatusBadge.jsx';
import { DuplicateGroupModal } from '../components/preview/DuplicateGroupModal.jsx';
import { formatNumber, formatTimestamp, formatCellValue } from '../utils/formatters.js';

const TABS = [
  { id: 'ALL', label: 'All' },
  { id: 'DUPLICATE', label: 'Duplicates' },
  { id: 'LATEST', label: 'Latest Kept' },
  { id: 'UNIQUE', label: 'Unique' },
  { id: 'REVIEW', label: 'Needs Check' },
];

export function Results() {
  const {
    activeHeaders,
    processingResult,
    autoCleanupAfterDownload,
    handleManualRecordAction,
    addToast,
    clearAllData,
    setActivePage,
  } = useApp();

  const [downloadingType, setDownloadingType] = useState(null);
  const [activeTab, setActiveTab] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [inspectedGroupId, setInspectedGroupId] = useState(null);

  const records = processingResult?.records || [];
  const duplicateGroups = processingResult?.duplicateGroups || [];
  const summary = processingResult?.summary;

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (activeTab === 'DUPLICATE' && r.status !== RECORD_STATUS.DUPLICATE) return false;
      if (activeTab === 'LATEST' && r.status !== RECORD_STATUS.LATEST_RECORD) return false;
      if (activeTab === 'UNIQUE' && r.status !== RECORD_STATUS.UNIQUE) return false;
      if (
        activeTab === 'REVIEW' &&
        r.status !== RECORD_STATUS.NEEDS_REVIEW &&
        r.status !== RECORD_STATUS.INVALID_DATA
      ) {
        return false;
      }
      if (q) {
        return (
          r.rollNumber.toLowerCase().includes(q) ||
          r.studentName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [records, activeTab, searchQuery]);

  const inspectedGroup = useMemo(
    () => duplicateGroups.find((g) => g.groupId === inspectedGroupId) || null,
    [duplicateGroups, inspectedGroupId]
  );

  if (!processingResult || !summary) {
    return (
      <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          No processed file yet. Drop an Excel file on Home to clean it automatically.
        </p>
        <button
          type="button"
          onClick={() => setActivePage('dashboard')}
          className="mt-4 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold cursor-pointer"
        >
          Go to Home
        </button>
      </div>
    );
  }

  const handleDownload = async (type) => {
    setDownloadingType(type);
    try {
      let buffer;
      let fileName;

      if (type === 'clean') {
        buffer = await generateCleanWorkbookBuffer(records, activeHeaders);
        fileName = 'Clean_Student_Records.xlsx';
      } else if (type === 'duplicates') {
        buffer = await generateDuplicateWorkbookBuffer(records, activeHeaders);
        fileName = 'Duplicate_Student_Records.xlsx';
      } else {
        buffer = await generateProcessingReportBuffer(summary, records);
        fileName = 'Processing_Report.xlsx';
      }

      const url = triggerExcelDownload(buffer, fileName);
      registerBlobUrl(url);
      addToast('success', `${fileName} downloaded.`);

      setTimeout(() => {
        revokeBlobUrl(url);
        if (type === 'clean' && autoCleanupAfterDownload) {
          clearAllData('dashboard', true);
          addToast('info', 'Done! Temporary data cleared from memory.');
        }
      }, 1500);
    } catch (err) {
      addToast('error', err?.message || 'Failed to generate Excel file.');
    } finally {
      setDownloadingType(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Compact Top Action Bar */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
            Duplicate Rows Cleaned — Ready to Download
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {formatNumber(summary.totalRecords)} total rows •{' '}
            <strong className="text-emerald-600 dark:text-emerald-400">
              {formatNumber(summary.recordsToKeep)} rows kept
            </strong>{' '}
            •{' '}
            <strong className="text-rose-600 dark:text-rose-400">
              {formatNumber(summary.recordsToRemove)} duplicate rows removed
            </strong>
            {summary.needsReviewRecords > 0 && (
              <>
                {' '}•{' '}
                <strong className="text-amber-600 dark:text-amber-400">
                  {formatNumber(summary.needsReviewRecords)} rows need check
                </strong>
              </>
            )}
            {' '}• All original columns preserved
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={Boolean(downloadingType)}
            onClick={() => handleDownload('clean')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-md cursor-pointer disabled:opacity-60"
          >
            {downloadingType === 'clean' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            Download Clean Excel
          </button>

          <button
            type="button"
            disabled={Boolean(downloadingType)}
            onClick={() => handleDownload('duplicates')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            <FileWarning className="w-3.5 h-3.5" />
            Duplicates
          </button>

          <button
            type="button"
            disabled={Boolean(downloadingType)}
            onClick={() => handleDownload('report')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-blue-300 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            <FileBarChart2 className="w-3.5 h-3.5" />
            Report
          </button>

          <button
            type="button"
            onClick={() => setActivePage('mapping')}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Columns3 className="w-3.5 h-3.5" />
            Change Key Columns
          </button>

          <button
            type="button"
            onClick={() => clearAllData('dashboard')}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            New File
          </button>
        </div>
      </div>

      {/* Compact Inline Preview Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-slate-900 text-white dark:bg-blue-600'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative sm:w-60">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Roll No or Name..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div className="overflow-x-auto max-h-107.5">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="py-2.5 px-3 font-semibold">Row</th>
                <th className="py-2.5 px-3 font-semibold">Status</th>
                <th className="py-2.5 px-3 font-semibold">Roll No</th>
                <th className="py-2.5 px-3 font-semibold">Student Name</th>
                <th className="py-2.5 px-3 font-semibold">Department</th>
                <th className="py-2.5 px-3 font-semibold">Updated Time</th>
                <th className="py-2.5 px-3 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
              {filteredRecords.slice(0, 100).map((rec) => (
                <tr key={rec.id} className={getRowHighlightClass(rec.status)}>
                  <td className="py-2 px-3 font-mono font-semibold">#{rec.rowNumber}</td>
                  <td className="py-2 px-3">
                    <StatusBadge status={rec.status} />
                  </td>
                  <td className="py-2 px-3 font-mono font-medium">
                    {rec.rollNumber || <span className="text-rose-500">Missing</span>}
                  </td>
                  <td className="py-2 px-3 font-medium">{rec.studentName || '—'}</td>
                  <td className="py-2 px-3 font-medium">
                    {rec.department || <span className="text-rose-500">Missing</span>}
                  </td>
                  <td className="py-2 px-3 whitespace-nowrap">
                    {rec.timestamp?.valid
                      ? formatTimestamp(rec.timestamp.ms, rec.timestamp.isTimeOnly)
                      : formatCellValue(rec.rawTimestamp) || 'Missing'}
                  </td>
                  <td className="py-2 px-3 whitespace-nowrap">
                    {rec.duplicateGroupId ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleManualRecordAction(rec.id, 'KEEP')}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200 font-semibold cursor-pointer"
                        >
                          <Check className="w-3 h-3" />
                          Keep
                        </button>
                        <button
                          type="button"
                          onClick={() => handleManualRecordAction(rec.id, 'REMOVE')}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-rose-100 dark:bg-rose-900/50 text-rose-800 dark:text-rose-200 font-semibold cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          Remove
                        </button>
                        <button
                          type="button"
                          onClick={() => setInspectedGroupId(rec.duplicateGroupId)}
                          className="p-1 rounded-md bg-white/80 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-blue-600 dark:text-blue-400 cursor-pointer"
                          title="Compare group"
                        >
                          <Eye className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filteredRecords.length > 100 && (
          <div className="p-2.5 text-center text-xs text-slate-500 border-t border-slate-200 dark:border-slate-800">
            Showing first 100 of {formatNumber(filteredRecords.length)} rows.{' '}
            <button
              type="button"
              onClick={() => setActivePage('preview')}
              className="text-blue-600 dark:text-blue-400 font-semibold hover:underline cursor-pointer"
            >
              Open Full Paginated Preview →
            </button>
          </div>
        )}
      </div>

      <DuplicateGroupModal
        group={inspectedGroup}
        headers={activeHeaders}
        onAction={handleManualRecordAction}
        onClose={() => setInspectedGroupId(null)}
      />
    </div>
  );
}
