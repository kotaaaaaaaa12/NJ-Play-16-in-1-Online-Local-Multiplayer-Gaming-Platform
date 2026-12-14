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
// v1.4.19: some pinches still slipped through (Kotaro: 「時々出来る」).
// Block any two-finger touchmove outright; the app has no two-finger
// gestures.
document.addEventListener(
  'touchmove',
  (e) => {
    if (e.touches.length > 1) e.preventDefault();
  },
  { passive: false },
);

createRoot(document.getElementById('root')!).render(
  <App />
);
