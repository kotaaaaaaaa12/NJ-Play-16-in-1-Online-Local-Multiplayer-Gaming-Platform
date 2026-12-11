// v1.3.5: lazy-chunk reload retry.
//
// A redeploy changes the hashed chunk filenames. A browser holding a
// cached old index.html then requests a chunk that no longer exists on
// the Worker, and the dynamic import() rejects with "Failed to fetch
// dynamically imported module". The app had no error boundary, so that
// rejection unmounted the whole React tree and the user saw a blank
// screen — this is what happened when opening the shop (SkinsStore is
// React.lazy). Verified locally: deleting the SkinsStore chunk and
// clicking SHOP left #root empty with exactly that error.
//
// This helper reloads the page once on a chunk-load failure so the
// browser fetches a fresh index.html with current chunk hashes. The
// sessionStorage flag stops reload loops: if the import still fails
// after the reload, the error is rethrown and the nearest
// ErrorBoundary shows a reload prompt instead of a blank screen.
import React from 'react';

export function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
  chunkName: string,
): React.LazyExoticComponent<T> {
  return React.lazy(async () => {
    try {
      return await importer();
    } catch (err) {
      const flag = `nj-chunk-retry-${chunkName}`;
      let alreadyRetried = false;
      try {
        alreadyRetried = sessionStorage.getItem(flag) === '1';
        if (!alreadyRetried) sessionStorage.setItem(flag, '1');
      } catch {
        // sessionStorage unavailable — fall through and rethrow below.
        alreadyRetried = true;
      }
      if (!alreadyRetried) {
        window.location.reload();
        // The reload replaces the page; never resolve so React stays on
        // the Suspense fallback meanwhile.
        return new Promise<{ default: T }>(() => {});
      }
      throw err;
    }
  });
}
