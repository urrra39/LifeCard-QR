import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';

import App from '@/App';
import '@/i18n';
import '@/index.css';
import { registerServiceWorker } from '@/pwa/registerSW';

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('LifeCard-QR: #root element not found in index.html');

ReactDOM.createRoot(rootEl).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
);

// Register the offline-first service worker. Auto-updates with no UI prompt.
registerServiceWorker();
