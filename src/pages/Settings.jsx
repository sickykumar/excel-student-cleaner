import React from 'react';
import { Settings as SettingsIcon, Sun, Moon, Shield } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';

export function Settings() {
  const {
    darkMode,
    setDarkMode,
    autoCleanupAfterDownload,
    setAutoCleanupAfterDownload,
    dateFormatPreference,
    setDateFormatPreference,
  } = useApp();

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
          <SettingsIcon className="w-6 h-6 text-blue-600 dark:text-blue-400" />
          Application Settings
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Configure appearance, date parsing defaults, and automatic post-download cleanup.
        </p>
      </div>

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800">
        <div className="p-5 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Color Theme</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Switch between light and dark mode.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDarkMode((d) => !d)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            {darkMode ? 'Light Mode' : 'Dark Mode'}
          </button>
        </div>

        <div className="p-5 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Shield className="w-4 h-4 text-emerald-500" />
              Auto-Cleanup After Clean Excel Download
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Automatically release Blob URLs, clear student records, and return to Upload after downloading Clean_Student_Records.xlsx.
            </p>
          </div>
          <input
            type="checkbox"
            checked={autoCleanupAfterDownload}
            onChange={(e) => setAutoCleanupAfterDownload(e.target.checked)}
            className="w-5 h-5 accent-blue-600 cursor-pointer"
          />
        </div>

        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Default Slash-Date Format
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              How ambiguous dates like 05/06/2025 are interpreted during timestamp parsing.
            </p>
          </div>
          <select
            value={dateFormatPreference}
            onChange={(e) => setDateFormatPreference(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white"
          >
            <option value="AUTO">Auto-Detect (Flag Ambiguous)</option>
            <option value="DD/MM/YYYY">DD/MM/YYYY</option>
            <option value="MM/DD/YYYY">MM/DD/YYYY</option>
          </select>
        </div>
      </div>
    </div>
  );
}
