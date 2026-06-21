/**
 * Application entry point. Loads runtime configuration (the API base URL) before
 * rendering so the axios client is ready for the first request.
 */

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.jsx';
import { loadConfig } from './config';
import { configureApi } from './api/client';

/**
 * Boots the application: loads config, configures axios, then renders.
 *
 * @returns {Promise<void>}
 */
async function boot() {
  const root = createRoot(document.getElementById('root'));
  try {
    const cfg = await loadConfig();
    configureApi(cfg.apiBaseUrl);
  } catch (err) {
    root.render(
      <div className="centered">
        Could not load configuration (public/.config.json): {String(err.message || err)}
      </div>,
    );
    return;
  }

  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

boot();
