import React, { useRef, useState } from 'react';
import {
  UploadCloud,
  FileSpreadsheet,
  Trash2,
  ArrowRight,
  AlertTriangle,
  Layers,
  RotateCcw,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { formatFileSize, formatNumber } from '../utils/formatters.js';
import { PrivacyBanner } from '../components/common/PrivacyBanner.jsx';

export function Upload() {
  const {
    uploadedFiles,
    activeFileId,
    setActiveFileId,
    combineFiles,
    setCombineFiles,
    handleFilesAdded,
    selectSheetForFile,
    removeUploadedFile,
    proceedToMapping,
    clearAllData,
    loadSampleDataset,
  } = useApp();

  const fileInputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  const onDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const onDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer?.files?.length) {
      handleFilesAdded(e.dataTransfer.files);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Step 1: Choose Your Student Excel File
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Works with any <span className="font-semibold">.xlsx</span>,{' '}
            <span className="font-semibold">.xls</span>, or <span className="font-semibold">.csv</span> file. Column order does not matter.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {uploadedFiles.length === 0 && (
            <button
              type="button"
              onClick={loadSampleDataset}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-blue-300 dark:border-blue-700 bg-blue-50 dark:bg-blue-950/40 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-100 cursor-pointer"
            >
              Try Sample File
            </button>
          )}
          {uploadedFiles.length > 0 && (
            <button
              type="button"
              onClick={() => clearAllData('upload')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Start Over
            </button>
          )}
        </div>
      </div>

      <PrivacyBanner />

      {/* Drag & Drop Zone */}
      <div
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        onClick={() => fileInputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
        }}
        className={`relative rounded-2xl border-2 border-dashed p-10 text-center transition-all cursor-pointer ${
          isDragging
            ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/30 scale-[1.01]'
            : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-blue-400 dark:hover:border-blue-600'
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
              handleFilesAdded(e.target.files);
              e.target.value = '';
            }
          }}
        />
        <div className="mx-auto w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
          <UploadCloud className="w-7 h-7" />
        </div>
        <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
          Drag & drop student Excel files here
        </h3>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          or <span className="text-blue-600 dark:text-blue-400 font-semibold">browse from your device</span>
        </p>
        <p className="mt-3 text-xs text-slate-400 dark:text-slate-500">
          Multiple files supported • Processed locally in Web Worker
        </p>
      </div>

      {/* Uploaded Files List */}
      {uploadedFiles.length > 0 && (
        <div className="space-y-4">
          {uploadedFiles.length > 1 && (
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-3">
                <Layers className="w-5 h-5 text-indigo-500 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Multiple Files Uploaded ({uploadedFiles.length})
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Combine compatible files into one dataset or process the selected file separately.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCombineFiles(false)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    !combineFiles
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Process Selected
                </button>
                <button
                  type="button"
                  onClick={() => setCombineFiles(true)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    combineFiles
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Combine All
                </button>
              </div>
            </div>
          )}

          <div className="space-y-3">
            {uploadedFiles.map((file) => {
              const isSelected = combineFiles || file.id === activeFileId;
              const currentSheetData = file.sheets[file.selectedSheet];
              const rowCount = currentSheetData?.rows?.length || 0;

              return (
                <div
                  key={file.id}
                  onClick={() => !combineFiles && setActiveFileId(file.id)}
                  className={`p-4 rounded-2xl bg-white dark:bg-slate-900 border transition-all ${
                    isSelected
                      ? 'border-blue-500 ring-1 ring-blue-500/30 shadow-sm'
                      : 'border-slate-200 dark:border-slate-800 opacity-75 hover:opacity-100'
                  } ${!combineFiles ? 'cursor-pointer' : ''}`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400">
                        <FileSpreadsheet className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                            {file.name}
                          </h4>
                          {isSelected && (
                            <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300">
                              Active
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {formatFileSize(file.size)} • {file.sheetNames.length} worksheet(s) •{' '}
                          {formatNumber(rowCount)} row(s) in selected sheet
                        </p>
                        {file.warning && (
                          <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            {file.warning}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center gap-2">
                        <label
                          htmlFor={`sheet-${file.id}`}
                          className="text-xs font-medium text-slate-500 dark:text-slate-400"
                        >
                          Worksheet:
                        </label>
                        <select
                          id={`sheet-${file.id}`}
                          value={file.selectedSheet}
                          onChange={(e) => selectSheetForFile(file.id, e.target.value)}
                          className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                          {file.sheetNames.map((name) => (
                            <option key={name} value={name}>
                              {name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeUploadedFile(file.id)}
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
                        aria-label={`Remove ${file.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={proceedToMapping}
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-base font-bold shadow-lg shadow-blue-500/25 transition-all cursor-pointer"
            >
              Next: Check Columns
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
