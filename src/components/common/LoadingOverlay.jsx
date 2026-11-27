import React from 'react';
import { Loader2, XCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';

export function LoadingOverlay() {
  const { isProcessing, processingMessage, cancelProcessing } = useApp();

  if (!isProcessing) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 text-center">
        <div className="mx-auto w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center text-blue-600 dark:text-blue-400">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
        <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
          Processing Locally
        </h3>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          {processingMessage || 'Working in background Web Worker...'}
        </p>
        <button
          type="button"
          onClick={cancelProcessing}
          className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <XCircle className="w-4 h-4 text-rose-500" />
          Cancel Processing
        </button>
      </div>
    </div>
  );
}
