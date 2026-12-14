import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

// v1.4.18: pinch zoom badly breaks the fixed game layout on phones and
// iPad (Kotaro). Android honours user-scalable=no + touch-action, but
// iOS Safari ignores the viewport restrictions, so block its gesture
// events as well.
for (const type of ['gesturestart', 'gesturechange', 'gestureend'] as const) {
  document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
}

createRoot(document.getElementById('root')!).render(
  <App />
);
