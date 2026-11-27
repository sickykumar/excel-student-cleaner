import React from 'react';
import { ShieldCheck } from 'lucide-react';

export function PrivacyBanner({ compact = false }) {
  if (compact) {
    return (
      <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 text-emerald-800 dark:text-emerald-300 text-xs font-medium">
        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
        <span>100% Client-Side • Zero Server Uploads</span>
      </div>
    );
  }

  return (
    <div className="flex items-start sm:items-center gap-3 p-4 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50/70 to-sky-50 dark:from-emerald-950/40 dark:via-teal-950/30 dark:to-sky-950/30 border border-emerald-200/80 dark:border-emerald-800/60">
      <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 shrink-0">
        <ShieldCheck className="w-5 h-5" />
      </div>
      <p className="text-sm text-emerald-950 dark:text-emerald-100 font-medium leading-snug">
        Your Excel files are processed entirely on your device. No student data is uploaded to any server or database.
      </p>
    </div>
  );
}
