import React from 'react';
import { Check } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';

const STEPS = [
  { id: 'upload', number: 1, label: 'Choose File' },
  { id: 'mapping', number: 2, label: 'Check Columns' },
  { id: 'preview', number: 3, label: 'Review List' },
  { id: 'results', number: 4, label: 'Download' },
];

export function StepProgress() {
  const { activePage, setActivePage, activeHeaders, processingResult } = useApp();

  const currentIdx = STEPS.findIndex(
    (s) => s.id === activePage || (activePage === 'review' && s.id === 'preview')
  );

  if (currentIdx === -1 || activePage === 'results') return null;

  const canNavigate = (stepId) => {
    if (stepId === 'upload') return true;
    if (stepId === 'mapping') return activeHeaders.length > 0;
    if (stepId === 'preview' || stepId === 'results') return Boolean(processingResult);
    return false;
  };

  return (
    <div className="mb-6 p-3 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
      <div className="flex items-center justify-between gap-2 overflow-x-auto">
        {STEPS.map((step, idx) => {
          const isCurrent = idx === currentIdx;
          const isDone = idx < currentIdx;
          const enabled = canNavigate(step.id);

          return (
            <React.Fragment key={step.id}>
              <button
                type="button"
                disabled={!enabled}
                onClick={() => enabled && setActivePage(step.id)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all ${
                  isCurrent
                    ? 'bg-blue-600 text-white shadow-sm'
                    : isDone
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 cursor-pointer'
                      : enabled
                        ? 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer'
                        : 'text-slate-400 dark:text-slate-600 cursor-not-allowed'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                    isCurrent
                      ? 'bg-white text-blue-600'
                      : isDone
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {isDone ? <Check className="w-3.5 h-3.5" /> : step.number}
                </span>
                <span>{step.label}</span>
              </button>
              {idx < STEPS.length - 1 && (
                <div className="hidden sm:block flex-1 h-0.5 bg-slate-200 dark:bg-slate-800 min-w-4" />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}
