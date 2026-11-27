/**
 * Central cleanup service for Blob URLs, Web Workers, and session references.
 * Never claims secure memory overwriting or deletion of user-downloaded files.
 */

const activeBlobUrls = new Set();

export function registerBlobUrl(url) {
  if (url) activeBlobUrls.add(url);
}

export function revokeBlobUrl(url) {
  if (!url) return;
  try {
    URL.revokeObjectURL(url);
  } finally {
    activeBlobUrls.delete(url);
  }
}

export function revokeAllBlobUrls() {
  for (const url of activeBlobUrls) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // Ignore already-revoked URLs
    }
  }
  activeBlobUrls.clear();
}

export function terminateWorker(workerRef) {
  if (workerRef?.current) {
    try {
      workerRef.current.terminate();
    } catch {
      // Ignore termination errors
    }
    workerRef.current = null;
  }
}
