import React, { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { RefreshCw } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext.jsx';
import { AppShell } from './components/layout/AppShell.jsx';
import { ToastContainer } from './components/common/ToastContainer.jsx';
import { LoadingOverlay } from './components/common/LoadingOverlay.jsx';
import { ErrorBoundary } from './components/common/ErrorBoundary.jsx';
import { Dashboard } from './pages/Dashboard.jsx';
import { Upload } from './pages/Upload.jsx';
import { ColumnMapping } from './pages/ColumnMapping.jsx';
import { Preview } from './pages/Preview.jsx';
import { Review } from './pages/Review.jsx';
import { Results } from './pages/Results.jsx';
import { Privacy } from './pages/Privacy.jsx';
import { Settings } from './pages/Settings.jsx';

function PageRouter() {
  const { activePage } = useApp();

  switch (activePage) {
    case 'dashboard':
      return <Dashboard />;
    case 'upload':
      return <Upload />;
    case 'mapping':
      return <ColumnMapping />;
    case 'preview':
      return <Preview />;
    case 'review':
      return <Review />;
    case 'results':
      return <Results />;
    case 'privacy':
      return <Privacy />;
    case 'settings':
      return <Settings />;
    default:
      return <Dashboard />;
  }
}

export default function App() {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [updateSW, setUpdateSW] = useState(null);

  useEffect(() => {
    try {
      const swUpdater = registerSW({
        onNeedRefresh() {
          setUpdateAvailable(true);
        },
        onOfflineReady() {
          // App shell cached for offline use
        },
      });
      setUpdateSW(() => swUpdater);
    } catch {
      // Ignore if SW is not supported in current environment
    }
  }, []);

  return (
    <ErrorBoundary>
      <AppProvider>
        <AppShell>
          <PageRouter />
        </AppShell>
        <ToastContainer />
        <LoadingOverlay />

        {updateAvailable && (
          <div className="fixed bottom-4 left-4 z-50 flex items-center gap-3 px-4 py-3 rounded-2xl bg-slate-900 text-white shadow-xl border border-slate-700 text-xs font-medium">
            <span>A new version of Smart Excel Student Cleaner is available.</span>
            <button
              type="button"
              onClick={() => updateSW?.(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 font-semibold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Update
            </button>
          </div>
        )}
      </AppProvider>
    </ErrorBoundary>
  );
}
