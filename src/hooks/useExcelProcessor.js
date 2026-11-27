import { useRef, useCallback } from 'react';
import { terminateWorker } from '../services/cleanupService.js';
import { parseWorkbookBuffer } from '../services/excelReader.js';
import { detectColumnMappings } from '../services/headerDetector.js';
import { detectDuplicates as detectDuplicatesSync } from '../services/duplicateDetector.js';

/**
 * Manages a dedicated Web Worker for Excel parsing, header detection,
 * and duplicate detection so the main UI thread never freezes.
 * Automatically falls back to main-thread execution if Web Workers are unavailable.
 */
export function useExcelProcessor() {
  const workerRef = useRef(null);
  const pendingRef = useRef(new Map());
  const taskIdRef = useRef(0);

  const runFallback = useCallback((type, payload) => {
    if (type === 'PARSE_FILE') {
      return parseWorkbookBuffer(payload.buffer, payload.fileName);
    }
    if (type === 'DETECT_HEADERS') {
      return detectColumnMappings(payload.headers);
    }
    if (type === 'DETECT_DUPLICATES') {
      return detectDuplicatesSync(payload.rows, payload.mappings, payload.dateFormatPreference);
    }
    throw new Error(`Unknown task: ${type}`);
  }, []);

  const getWorker = useCallback(() => {
    if (!workerRef.current) {
      const worker = new Worker(new URL('../workers/excelWorker.js', import.meta.url), {
        type: 'module',
      });

      worker.onmessage = (event) => {
        const { id, ok, result, error } = event.data;
        const pending = pendingRef.current.get(id);
        if (!pending) return;
        pendingRef.current.delete(id);
        if (ok) {
          pending.resolve(result);
        } else {
          pending.reject(new Error(error || 'Worker task failed.'));
        }
      };

      worker.onerror = (err) => {
        for (const [, pending] of pendingRef.current.entries()) {
          pending.reject(new Error(err?.message || 'Excel worker encountered an error.'));
        }
        pendingRef.current.clear();
        terminateWorker(workerRef);
      };

      workerRef.current = worker;
    }
    return workerRef.current;
  }, []);

  const runTask = useCallback(
    (type, payload, transfer = []) => {
      if (typeof Worker === 'undefined') {
        try {
          return Promise.resolve(runFallback(type, payload));
        } catch (err) {
          return Promise.reject(err);
        }
      }

      return new Promise((resolve, reject) => {
        const id = ++taskIdRef.current;
        pendingRef.current.set(id, { resolve, reject });
        try {
          const worker = getWorker();
          worker.postMessage({ id, type, payload }, transfer);
        } catch {
          pendingRef.current.delete(id);
          try {
            resolve(runFallback(type, payload));
          } catch (fallbackErr) {
            reject(fallbackErr);
          }
        }
      });
    },
    [getWorker, runFallback]
  );

  const cancelAll = useCallback(() => {
    for (const [, pending] of pendingRef.current.entries()) {
      pending.reject(new Error('Processing cancelled by user.'));
    }
    pendingRef.current.clear();
    terminateWorker(workerRef);
  }, []);

  const parseFile = useCallback(
    async (file) => {
      const buffer = await file.arrayBuffer();
      return runTask('PARSE_FILE', { buffer, fileName: file.name }, [buffer]);
    },
    [runTask]
  );

  const detectHeaders = useCallback(
    (headers) => runTask('DETECT_HEADERS', { headers }),
    [runTask]
  );

  const detectDuplicates = useCallback(
    (rows, mappings, dateFormatPreference) =>
      runTask('DETECT_DUPLICATES', { rows, mappings, dateFormatPreference }),
    [runTask]
  );

  return {
    parseFile,
    detectHeaders,
    detectDuplicates,
    cancelAll,
  };
}
