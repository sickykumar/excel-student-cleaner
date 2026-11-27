import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useExcelProcessor } from '../hooks/useExcelProcessor.js';
import { validateUploadFile } from '../utils/validators.js';
import { applyManualOverride } from '../services/duplicateDetector.js';
import { validateColumnMappings } from '../services/columnMapper.js';
import { revokeAllBlobUrls } from '../services/cleanupService.js';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const processor = useExcelProcessor();

  const [activePage, setActivePage] = useState('dashboard');
  const [darkMode, setDarkMode] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Upload & schema state (in-memory only)
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const [activeFileId, setActiveFileId] = useState(null);
  const [combineFiles, setCombineFiles] = useState(false);

  // Mapping state
  const [activeHeaders, setActiveHeaders] = useState([]);
  const [activeRows, setActiveRows] = useState([]);
  const [detectionResult, setDetectionResult] = useState(null);
  const [confirmedMappings, setConfirmedMappings] = useState({
    rollNumber: '',
    studentName: '',
    department: '',
    updatedAt: '',
  });
  const [dateFormatPreference, setDateFormatPreference] = useState('AUTO');

  // Duplicate detection results
  const [processingResult, setProcessingResult] = useState(null);

  // UI & settings state
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingMessage, setProcessingMessage] = useState('');
  const [toasts, setToasts] = useState([]);
  const [autoCleanupAfterDownload, setAutoCleanupAfterDownload] = useState(true);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const addToast = useCallback((type, message) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  /**
   * Clear all student data, Blob URLs, and terminate Web Worker.
   */
  const clearAllData = useCallback(
    (redirectTo = 'upload', silent = false) => {
      processor.cancelAll();
      revokeAllBlobUrls();
      setUploadedFiles([]);
      setActiveFileId(null);
      setCombineFiles(false);
      setActiveHeaders([]);
      setActiveRows([]);
      setDetectionResult(null);
      setConfirmedMappings({
        rollNumber: '',
        studentName: '',
        department: '',
        updatedAt: '',
      });
      setDateFormatPreference('AUTO');
      setProcessingResult(null);
      setIsProcessing(false);
      setProcessingMessage('');
      if (redirectTo) {
        setActivePage(redirectTo);
      }
      if (!silent) {
        addToast('success', 'All uploaded files and student records cleared from memory.');
      }
    },
    [processor, addToast]
  );

  const handleFilesAdded = useCallback(
    async (fileList) => {
      const files = Array.from(fileList || []);
      if (files.length === 0) return;

      setIsProcessing(true);
      setProcessingMessage('Reading Excel file(s) locally in browser...');

      const newlyParsed = [];
      for (const file of files) {
        const validation = validateUploadFile(file);
        if (!validation.valid) {
          addToast('error', validation.error);
          continue;
        }
        if (validation.warning) {
          addToast('warning', validation.warning);
        }

        try {
          const parsed = await processor.parseFile(file);
          const firstSheet = parsed.sheetNames[0];
          newlyParsed.push({
            id: `file_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            name: file.name,
            size: file.size,
            sheetNames: parsed.sheetNames,
            selectedSheet: firstSheet,
            sheets: parsed.sheets,
            warning: validation.warning,
          });
        } catch (err) {
          addToast('error', err.message || `Could not parse "${file.name}".`);
        }
      }

      if (newlyParsed.length > 0) {
        setUploadedFiles((prev) => {
          const updated = [...prev, ...newlyParsed];
          if (!activeFileId) {
            setActiveFileId(newlyParsed[0].id);
          }
          return updated;
        });
        addToast(
          'success',
          `Loaded ${newlyParsed.length} file${newlyParsed.length > 1 ? 's' : ''} securely in memory.`
        );
      }

      setIsProcessing(false);
      setProcessingMessage('');
    },
    [processor, activeFileId, addToast]
  );

  const selectSheetForFile = useCallback((fileId, sheetName) => {
    setUploadedFiles((prev) =>
      prev.map((f) => (f.id === fileId ? { ...f, selectedSheet: sheetName } : f))
    );
  }, []);

  const removeUploadedFile = useCallback(
    (fileId) => {
      setUploadedFiles((prev) => {
        const next = prev.filter((f) => f.id !== fileId);
        if (activeFileId === fileId) {
          setActiveFileId(next[0]?.id || null);
        }
        return next;
      });
      setProcessingResult(null);
    },
    [activeFileId]
  );

  /**
   * Prepare active dataset (either single selected file or combined compatible files)
   * and run dynamic header detection.
   */
  const proceedToMapping = useCallback(async () => {
    if (uploadedFiles.length === 0) {
      addToast('error', 'Please upload at least one Excel or CSV file.');
      return;
    }

    let targetFiles = [];
    if (combineFiles && uploadedFiles.length > 1) {
      targetFiles = uploadedFiles;
    } else {
      const selected = uploadedFiles.find((f) => f.id === activeFileId) || uploadedFiles[0];
      targetFiles = [selected];
    }

    // Extract sheets and validate non-empty
    const sheetDatasets = targetFiles.map((f) => ({
      fileName: f.name,
      sheetName: f.selectedSheet,
      ...f.sheets[f.selectedSheet],
    }));

    const emptySheet = sheetDatasets.find((s) => s.isEmpty || s.headers.length === 0);
    if (emptySheet) {
      addToast(
        'error',
        `Worksheet "${emptySheet.sheetName}" in "${emptySheet.fileName}" is empty.`
      );
      return;
    }

    // Check schema compatibility if combining multiple files
    const baseHeaders = sheetDatasets[0].headers;
    if (sheetDatasets.length > 1) {
      const baseSet = new Set(baseHeaders);
      for (let i = 1; i < sheetDatasets.length; i++) {
        const otherHeaders = sheetDatasets[i].headers;
        const sameLength = otherHeaders.length === baseHeaders.length;
        const allMatch = sameLength && otherHeaders.every((h) => baseSet.has(h));
        if (!allMatch) {
          addToast(
            'error',
            `Cannot combine "${sheetDatasets[i].fileName}" (${sheetDatasets[i].sheetName}): column headers do not match "${sheetDatasets[0].fileName}". Process files separately or align headers.`
          );
          return;
        }
      }
    }

    const combinedRows = sheetDatasets.flatMap((s) => s.rows);

    setIsProcessing(true);
    setProcessingMessage('Analyzing column headers dynamically...');
    try {
      const detection = await processor.detectHeaders(baseHeaders);
      setActiveHeaders(baseHeaders);
      setActiveRows(combinedRows);
      setDetectionResult(detection);
      setConfirmedMappings(detection.mappings);
      setProcessingResult(null);
      setActivePage('mapping');
    } catch (err) {
      addToast('error', err.message || 'Failed to analyze column headers.');
    } finally {
      setIsProcessing(false);
      setProcessingMessage('');
    }
  }, [uploadedFiles, combineFiles, activeFileId, processor, addToast]);

  /**
   * Run duplicate detection in Web Worker using confirmed column mappings.
   */
  const runDuplicateDetection = useCallback(
    async (mappingsToUse = confirmedMappings, formatPref = dateFormatPreference) => {
      if (!activeRows || activeRows.length === 0) {
        addToast('error', 'No student rows available to process.');
        return;
      }

      setIsProcessing(true);
      setProcessingMessage('Detecting duplicates & comparing timestamps...');
      try {
        const result = await processor.detectDuplicates(activeRows, mappingsToUse, formatPref);
        setConfirmedMappings(mappingsToUse);
        setDateFormatPreference(formatPref);
        setProcessingResult(result);
        setActivePage('preview');
        addToast(
          'success',
          `Processed ${result.summary.totalRecords} records: ${result.summary.duplicateGroups} duplicate group(s) found.`
        );
      } catch (err) {
        addToast('error', err.message || 'Duplicate detection failed.');
      } finally {
        setIsProcessing(false);
        setProcessingMessage('');
      }
    },
    [activeRows, confirmedMappings, dateFormatPreference, processor, addToast]
  );

  const handleManualRecordAction = useCallback((recordId, action) => {
    setProcessingResult((prev) => {
      if (!prev) return prev;
      return applyManualOverride(prev.records, prev.duplicateGroups, recordId, action);
    });
  }, []);

  const cancelProcessing = useCallback(() => {
    processor.cancelAll();
    setIsProcessing(false);
    setProcessingMessage('');
    addToast('info', 'Processing cancelled.');
  }, [processor, addToast]);

  /**
   * 1-Step Instant Auto-Process:
   * Upload file -> auto-select first sheet -> auto-detect columns ->
   * if confident & valid, immediately detect duplicates and jump straight to Results!
   * Otherwise, open Column Mapping only if user input is actually needed.
   */
  const quickProcessFiles = useCallback(
    async (fileList) => {
      const files = Array.from(fileList || []);
      if (files.length === 0) return;

      // Single file fast-path (most common)
      if (files.length === 1) {
        const file = files[0];
        const validation = validateUploadFile(file);
        if (!validation.valid) {
          addToast('error', validation.error);
          return;
        }
        if (validation.warning) {
          addToast('warning', validation.warning);
        }

        setIsProcessing(true);
        setProcessingMessage('Reading file & automatically cleaning duplicates...');
        try {
          const parsed = await processor.parseFile(file);
          const firstSheet = parsed.sheetNames[0];
          const sheetData = parsed.sheets[firstSheet];

          const fileRecord = {
            id: `file_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            name: file.name,
            size: file.size,
            sheetNames: parsed.sheetNames,
            selectedSheet: firstSheet,
            sheets: parsed.sheets,
            warning: validation.warning,
          };

          setUploadedFiles([fileRecord]);
          setActiveFileId(fileRecord.id);
          setCombineFiles(false);

          if (!sheetData || sheetData.isEmpty || sheetData.headers.length === 0) {
            addToast('error', `Worksheet "${firstSheet}" in "${file.name}" is empty.`);
            setActivePage('upload');
            return;
          }

          const detection = await processor.detectHeaders(sheetData.headers);
          setActiveHeaders(sheetData.headers);
          setActiveRows(sheetData.rows);
          setDetectionResult(detection);
          setConfirmedMappings(detection.mappings);

          const mappingCheck = validateColumnMappings(detection.mappings, sheetData.headers);
          if (mappingCheck.valid && !detection.requiresManualReview) {
            const result = await processor.detectDuplicates(
              sheetData.rows,
              detection.mappings,
              dateFormatPreference
            );
            setProcessingResult(result);
            setActivePage('results');
            addToast(
              'success',
              `Done! ${result.summary.recordsToKeep} kept, ${result.summary.recordsToRemove} duplicates removed.`
            );
          } else {
            setProcessingResult(null);
            setActivePage('mapping');
            addToast('info', 'Please confirm the highlighted column(s) to continue.');
          }
        } catch (err) {
          addToast('error', err?.message || `Could not process "${file.name}".`);
        } finally {
          setIsProcessing(false);
          setProcessingMessage('');
        }
        return;
      }

      // Multiple files: load them and go to upload to confirm combine vs separate
      await handleFilesAdded(files);
      setActivePage('upload');
    },
    [processor, dateFormatPreference, addToast, handleFilesAdded]
  );

  /**
   * Load a small built-in sample dataset and immediately show cleaned results in 1 click.
   */
  const loadSampleDataset = useCallback(async () => {
    const sampleHeaders = ['University Roll No', 'Student Name', 'Department', 'Email', 'Updated At'];
    const sampleRows = [
      {
        rowNumber: 2,
        sourceFile: 'Sample_Students.xlsx',
        sourceSheet: 'Sheet1',
        data: {
          'University Roll No': '220101',
          'Student Name': 'Rahul',
          Department: 'CSE',
          Email: 'rahul.old@college.edu',
          'Updated At': '2025-02-10 10:00 AM',
        },
      },
      {
        rowNumber: 3,
        sourceFile: 'Sample_Students.xlsx',
        sourceSheet: 'Sheet1',
        data: {
          'University Roll No': '220101',
          'Student Name': 'Rahul Kumar',
          Department: 'CSE',
          Email: 'rahul.kumar@college.edu',
          'Updated At': '2025-02-10 12:00 PM',
        },
      },
      {
        rowNumber: 4,
        sourceFile: 'Sample_Students.xlsx',
        sourceSheet: 'Sheet1',
        data: {
          'University Roll No': '220101',
          'Student Name': 'Amit Sharma',
          Department: 'ECE',
          Email: 'amit@college.edu',
          'Updated At': '2025-02-10 11:00 AM',
        },
      },
      {
        rowNumber: 5,
        sourceFile: 'Sample_Students.xlsx',
        sourceSheet: 'Sheet1',
        data: {
          'University Roll No': '220102',
          'Student Name': 'Priya Verma',
          Department: 'CSE',
          Email: 'priya@college.edu',
          'Updated At': '2025-02-10 09:00 AM',
        },
      },
      {
        rowNumber: 6,
        sourceFile: 'Sample_Students.xlsx',
        sourceSheet: 'Sheet1',
        data: {
          'University Roll No': '220103',
          'Student Name': 'Neha Gupta',
          Department: 'IT',
          Email: 'neha@college.edu',
          'Updated At': '2025-02-11 02:30 PM',
        },
      },
      {
        rowNumber: 7,
        sourceFile: 'Sample_Students.xlsx',
        sourceSheet: 'Sheet1',
        data: {
          'University Roll No': '220103',
          'Student Name': 'Neha R. Gupta',
          Department: 'IT',
          Email: 'neha.g@college.edu',
          'Updated At': '2025-02-11 02:30 PM',
        },
      },
    ];

    setIsProcessing(true);
    setProcessingMessage('Processing sample student file...');
    try {
      const detection = await processor.detectHeaders(sampleHeaders);
      setUploadedFiles([
        {
          id: 'sample_file',
          name: 'Sample_Students.xlsx',
          size: 4096,
          sheetNames: ['Sheet1'],
          selectedSheet: 'Sheet1',
          sheets: { Sheet1: { headers: sampleHeaders, rows: sampleRows, isEmpty: false } },
          warning: null,
        },
      ]);
      setActiveFileId('sample_file');
      setActiveHeaders(sampleHeaders);
      setActiveRows(sampleRows);
      setDetectionResult(detection);
      setConfirmedMappings(detection.mappings);

      const result = await processor.detectDuplicates(
        sampleRows,
        detection.mappings,
        dateFormatPreference
      );
      setProcessingResult(result);
      setActivePage('results');
      addToast('success', 'Sample file cleaned automatically!');
    } finally {
      setIsProcessing(false);
      setProcessingMessage('');
    }
  }, [processor, dateFormatPreference, addToast]);

  const value = {
    activePage,
    setActivePage,
    darkMode,
    setDarkMode,
    isOnline,
    uploadedFiles,
    activeFileId,
    setActiveFileId,
    combineFiles,
    setCombineFiles,
    activeHeaders,
    activeRows,
    detectionResult,
    confirmedMappings,
    setConfirmedMappings,
    dateFormatPreference,
    setDateFormatPreference,
    processingResult,
    isProcessing,
    processingMessage,
    toasts,
    addToast,
    dismissToast,
    autoCleanupAfterDownload,
    setAutoCleanupAfterDownload,
    handleFilesAdded,
    selectSheetForFile,
    removeUploadedFile,
    proceedToMapping,
    runDuplicateDetection,
    handleManualRecordAction,
    cancelProcessing,
    clearAllData,
    loadSampleDataset,
    quickProcessFiles,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
