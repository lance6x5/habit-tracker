import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { HabitProvider } from './hooks.js';
import { ToastProvider } from './components/Toast.jsx';
import './styles.css';

import { initInstallButton } from './install.js';

// Offer an "Install app" button when the browser allows it and the app isn't installed yet.
// Called before rendering so an early beforeinstallprompt event is never missed.
initInstallButton({ appName: 'Daystack', selector: '.app-header' });

// The service worker is registered automatically by vite-plugin-pwa
// (registerType: 'autoUpdate'), which injects registerSW.js into index.html.

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ToastProvider>
      <HabitProvider>
        <App />
      </HabitProvider>
    </ToastProvider>
  </StrictMode>
);
