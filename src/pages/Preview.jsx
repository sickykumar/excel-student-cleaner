import React, { useState, useMemo } from 'react';
import {
  Search,
  ArrowUpDown,
  ArrowRight,
  Eye,
  Check,
  Trash2,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { RECORD_STATUS } from '../services/duplicateDetector.js';
import { StatusBadge, getRowHighlightClass } from '../components/common/StatusBadge.jsx';
import { DuplicateGroupModal } from '../components/preview/DuplicateGroupModal.jsx';
import { formatNumber, formatTimestamp, formatCellValue } from '../utils/formatters.js';

const TABS = [
  { id: 'ALL', label: 'All Records' },
  { id: 'DUPLICATE', label: 'Duplicate Records' },
  { id: 'LATEST', label: 'Latest Records' },
  { id: 'UNIQUE', label: 'Unique Records' },
  { id: 'REVIEW', label: 'Needs Review' },
];

const PAGE_SIZE = 50;

export function Preview() {
  const {
    activeHeaders,
    processingResult,
    handleManualRecordAction,
    setActivePage,
  } = useApp();

  const [activeTab, setActiveTab] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('rowNumber');
  const [sortAsc, setSortAsc] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [inspectedGroupId, setInspectedGroupId] = useState(null);

  const records = processingResult?.records || [];
  const duplicateGroups = processingResult?.duplicateGroups || [];
  const summary = processingResult?.summary;

  const departments = useMemo(() => {
    const set = new Set();
    for (const r of records) {
      if (r.department) set.add(r.department);
    }
    return Array.from(set).sort();
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return records
      .filter((r) => {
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
        if (deptFilter !== 'ALL' && r.department !== deptFilter) return false;
        if (q) {
          const matchRoll = r.rollNumber.toLowerCase().includes(q);
          const matchName = r.studentName.toLowerCase().includes(q);
          if (!matchRoll && !matchName) return false;
        }
        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortBy === 'rowNumber') cmp = a.rowNumber - b.rowNumber;
        else if (sortBy === 'rollNumber') cmp = a.rollNumber.localeCompare(b.rollNumber);
        else if (sortBy === 'studentName') cmp = a.studentName.localeCompare(b.studentName);
        else if (sortBy === 'department') cmp = a.department.localeCompare(b.department);
        else if (sortBy === 'timestamp') {
          cmp = (a.timestamp?.ms ?? -Infinity) - (b.timestamp?.ms ?? -Infinity);
        }
        return sortAsc ? cmp : -cmp;
      });
  }, [records, activeTab, deptFilter, searchQuery, sortBy, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pageRecords = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRecords.slice(start, start + PAGE_SIZE);
  }, [filteredRecords, safePage]);

  const inspectedGroup = useMemo(
    () => duplicateGroups.find((g) => g.groupId === inspectedGroupId) || null,
    [duplicateGroups, inspectedGroupId]
  );

  const toggleSort = (col) => {
    if (sortBy === col) setSortAsc((s) => !s);
    else {
      setSortBy(col);
      setSortAsc(true);
    }
  };

  if (!processingResult || !summary) {
    return (
      <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          No processed dataset yet. Upload an Excel file and confirm column mapping first.
        </p>
        <button
          type="button"
          onClick={() => setActivePage('upload')}
          className="mt-4 px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold cursor-pointer"
        >
          Upload Excel
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Step 3: Review Student List
          </h2>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
              Green = Kept (Latest)
            </span>
            <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300">
              Red = Removed (Old Duplicate)
            </span>
            <span className="px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300">
              Blue = Kept (Unique)
            </span>
            <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
              Yellow = Please Check
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {summary.needsReviewRecords > 0 && (
            <button
              type="button"
              onClick={() => setActivePage('review')}
              className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs sm:text-sm font-bold shadow-sm cursor-pointer"
            >
              Check {summary.needsReviewRecords} Flagged
            </button>
          )}
          <button
            type="button"
            onClick={() => setActivePage('results')}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-sm font-bold shadow-md cursor-pointer"
          >
            Next: Download Clean File
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total Records', val: summary.totalRecords, cls: 'text-slate-900 dark:text-white' },
          { label: 'Unique Students', val: summary.uniqueStudents, cls: 'text-blue-600 dark:text-blue-400' },
          { label: 'Duplicate Groups', val: summary.duplicateGroups, cls: 'text-indigo-600 dark:text-indigo-400' },
          { label: 'Records to Keep', val: summary.recordsToKeep, cls: 'text-emerald-600 dark:text-emerald-400' },
          { label: 'Duplicates Removed', val: summary.recordsToRemove, cls: 'text-rose-600 dark:text-rose-400' },
          { label: 'Needs Review', val: summary.needsReviewRecords, cls: 'text-amber-600 dark:text-amber-400' },
        ].map((card) => (
          <div
            key={card.label}
            className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm"
          >
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {card.label}
            </div>
            <div className={`mt-1 text-xl font-bold ${card.cls}`}>{formatNumber(card.val)}</div>
          </div>
        ))}
      </div>

      {/* Tabs & Filters */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setCurrentPage(1);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-slate-900 text-white dark:bg-blue-600'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search Roll No or Name..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <select
              value={deptFilter}
              onChange={(e) => {
                setDeptFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200"
            >
              <option value="ALL">All Departments</option>
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Excel-Like Table */}
        <div className="overflow-x-auto max-h-[560px]">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="py-3 px-3 font-semibold whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('rowNumber')}
                    className="inline-flex items-center gap-1 cursor-pointer"
                  >
                    Row #
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 font-semibold whitespace-nowrap">Status</th>
                <th className="py-3 px-3 font-semibold whitespace-nowrap">Group</th>
                <th className="py-3 px-3 font-semibold whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('rollNumber')}
                    className="inline-flex items-center gap-1 cursor-pointer"
                  >
                    Roll No
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 font-semibold whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('studentName')}
                    className="inline-flex items-center gap-1 cursor-pointer"
                  >
                    Student Name
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 font-semibold whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('department')}
                    className="inline-flex items-center gap-1 cursor-pointer"
                  >
                    Department
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 font-semibold whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('timestamp')}
                    className="inline-flex items-center gap-1 cursor-pointer"
                  >
                    Parsed Timestamp
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-3 font-semibold whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
              {pageRecords.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500 dark:text-slate-400">
                    No records match the current filter.
                  </td>
                </tr>
              ) : (
                pageRecords.map((rec) => (
                  <tr key={rec.id} className={`transition-colors ${getRowHighlightClass(rec.status)}`}>
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-700 dark:text-slate-200">
                      #{rec.rowNumber}
                    </td>
                    <td className="py-2.5 px-3">
                      <StatusBadge status={rec.status} />
                    </td>
                    <td className="py-2.5 px-3">
                      {rec.duplicateGroupId ? (
                        <button
                          type="button"
                          onClick={() => setInspectedGroupId(rec.duplicateGroupId)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/80 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          <Eye className="w-3 h-3" />
                          {rec.duplicateGroupId}
                        </button>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-medium text-slate-900 dark:text-slate-100">
                      {rec.rollNumber || <span className="text-rose-500 italic">Missing</span>}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-slate-100">
                      {rec.studentName || '—'}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-800 dark:text-slate-200">
                      {rec.department || <span className="text-rose-500 italic">Missing</span>}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-700 dark:text-slate-300">
                      {rec.timestamp?.valid ? (
                        formatTimestamp(rec.timestamp.ms, rec.timestamp.isTimeOnly)
                      ) : (
                        <span className="text-amber-700 dark:text-amber-400 font-medium">
                          {formatCellValue(rec.rawTimestamp) || 'Missing'} ({rec.timestamp?.reason})
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {rec.duplicateGroupId ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleManualRecordAction(rec.id, 'KEEP')}
                            title="Manually Keep"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-200 font-semibold cursor-pointer"
                          >
                            <Check className="w-3 h-3" />
                            Keep
                          </button>
                          <button
                            type="button"
                            onClick={() => handleManualRecordAction(rec.id, 'REMOVE')}
                            title="Manually Remove"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-100 dark:bg-rose-900/50 text-rose-800 dark:text-rose-200 hover:bg-rose-200 font-semibold cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            Remove
                          </button>
                          {rec.manualAction && (
                            <button
                              type="button"
                              onClick={() => handleManualRecordAction(rec.id, 'AUTO')}
                              title="Restore Auto Selection"
                              className="p-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
          <span>
            Showing {filteredRecords.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
            {Math.min(safePage * PAGE_SIZE, filteredRecords.length)} of{' '}
            {formatNumber(filteredRecords.length)} records
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-semibold">
              Page {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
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
