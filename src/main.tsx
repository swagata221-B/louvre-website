import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './app/App';
import './styles.css';
import './louvre/louvre.css';
import './cinematic/cinematic.css';
import './heritage/heritage.css';

// Installable, offline-capable app (production builds only, so development always sees fresh code).
// The offline service worker is only used when the game is served from the domain root.
if (import.meta.env.PROD && import.meta.env.BASE_URL === '/' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js', { scope: '/play/' }).catch(() => {}); });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
