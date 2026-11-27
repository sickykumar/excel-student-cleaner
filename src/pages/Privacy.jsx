import React from 'react';
import { ShieldCheck, Lock, Cpu, HardDrive, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { PrivacyBanner } from '../components/common/PrivacyBanner.jsx';

export function Privacy() {
  const { clearAllData } = useApp();

  const guarantees = [
    {
      icon: Lock,
      title: 'Zero Server Uploads',
      desc: 'No backend APIs, no cloud storage, and no external endpoints ever receive your uploaded files or student records.',
    },
    {
      icon: Cpu,
      title: 'In-Memory Web Worker Processing',
      desc: 'SheetJS, ExcelJS, and duplicate detection run inside an isolated browser Web Worker and React memory.',
    },
    {
      icon: HardDrive,
      title: 'Zero Student Data Persistence',
      desc: 'Student records are never written to LocalStorage, IndexedDB, SessionStorage, or cookies.',
    },
    {
      icon: Trash2,
      title: 'Automatic Session Cleanup',
      desc: 'Blob URLs are revoked and in-memory rows, parsed buffers, and workers are cleared after Clean Excel download or manual reset.',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
          <ShieldCheck className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
          Privacy & Security Architecture
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Built from the ground up as a 100% client-side, privacy-first application.
        </p>
      </div>

      <PrivacyBanner />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {guarantees.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm"
            >
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <Icon className="w-5 h-5" />
              </div>
              <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
                {item.title}
              </h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {item.desc}
              </p>
            </div>
          );
        })}
      </div>

      <div className="p-5 rounded-2xl bg-slate-100 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
            Immediate Memory Wipe
          </h4>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            Clear all uploaded files, parsed rows, and temporary export URLs from browser memory right now.
          </p>
        </div>
        <button
          type="button"
          onClick={() => clearAllData('upload')}
          className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer shrink-0"
        >
          Clear All Data Now
        </button>
      </div>
    </div>
  );
}
