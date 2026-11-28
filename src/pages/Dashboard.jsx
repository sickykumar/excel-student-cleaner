import React, { useRef, useState } from 'react';
import { UploadCloud, ShieldCheck, Sparkles, ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';

export function Dashboard() {
  const { loadSampleDataset, quickProcessFiles } = useApp();
  const fileInputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (fileList) => {
    if (!fileList || fileList.length === 0) return;
    quickProcessFiles(fileList);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-blue-600 via-indigo-600 to-slate-900 text-white shadow-xl">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
          100% Private • Processed Only on Your Device
        </span>

        <h2 className="mt-4 text-2xl sm:text-3xl font-bold tracking-tight">
          Remove Duplicate Student Rows — Keep All Your Columns
        </h2>
        <p className="mt-1.5 text-sm text-blue-100">
          Automatically finds duplicate student rows (using University Roll Number + Department), removes older rows, and keeps only the latest row with all original columns intact.
        </p>

        {/* Big Instant Drag & Drop Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setIsDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer?.files?.length) {
              handleFiles(e.dataTransfer.files);
            }
          }}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
          }}
          className={`mt-6 rounded-2xl border-2 border-dashed p-8 sm:p-10 text-center transition-all cursor-pointer ${
            isDragging
              ? 'border-emerald-300 bg-white/25 scale-[1.01]'
              : 'border-white/45 bg-white/10 hover:bg-white/15 hover:border-white/80'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) {
                handleFiles(e.target.files);
                e.target.value = '';
              }
            }}
          />
          <div className="mx-auto w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center">
            <UploadCloud className="w-7 h-7 text-white" />
          </div>
          <p className="mt-3 text-lg font-bold text-white">
            Drag & Drop Excel File Here
          </p>
          <p className="mt-1 text-xs sm:text-sm text-blue-100">
            or click to browse (.xlsx, .xls, .csv) — columns are detected automatically
          </p>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-blue-700 hover:bg-blue-50 text-sm font-bold shadow-md cursor-pointer"
            >
              Choose File
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={loadSampleDataset}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 text-sm font-semibold cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              Try Sample File
            </button>
          </div>

          <span className="text-xs text-blue-100/90">
            No server upload • Auto-clears after download
          </span>
        </div>
      </div>
    </div>
  );
}
