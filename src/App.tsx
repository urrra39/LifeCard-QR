import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';

import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';

const HomePage = lazy(() => import('@/pages/HomePage'));
const CreatePage = lazy(() => import('@/pages/CreatePage'));
const ViewPage = lazy(() => import('@/pages/ViewPage'));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));

function PageFallback() {
  return (
    <div className="flex flex-1 items-center justify-center py-16" aria-busy="true">
      <div className="relative h-12 w-12">
        <span className="absolute inset-0 rounded-full bg-brand-500 opacity-50 animate-pulse-ring" />
        <span className="absolute inset-2 rounded-full bg-brand-600" />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <div className="flex min-h-full flex-col bg-ink-50 dark:bg-ink-950">
      <Header />
      <main className="flex-1 mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/create" element={<CreatePage />} />
            <Route path="/v" element={<ViewPage />} />
            <Route path="/view" element={<Navigate to="/v" replace />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
