// v1.3.5: error boundary for lazily loaded sections.
//
// Without any error boundary, a failed lazy import (e.g. a chunk that
// no longer exists after a redeploy) unmounted the whole React tree
// and left a blank screen. This boundary catches render errors in the
// section it wraps and shows a reload prompt instead, keeping the rest
// of the app usable. The fallback text is static bilingual copy on
// purpose: the boundary itself must not depend on the i18n hook.
import { Component, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  // The react package ships no type declarations in this project, so TS
  // infers Component from its JS and does not see `props`. Declare it
  // explicitly (erased at compile time; no runtime field is defined).
  declare props: ErrorBoundaryProps;
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: unknown): void {
    console.error('[ErrorBoundary]', error);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="w-full py-16 flex flex-col items-center justify-center gap-4 text-slate-400">
          <p className="font-bold text-center leading-relaxed">
            読み込みに失敗しました。更新後に再度お試しください。
            <br />
            Failed to load. Please reload and try again.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="px-5 py-2.5 bg-indigo-500 hover:bg-indigo-400 text-white rounded-xl text-xs font-black uppercase tracking-widest transition cursor-pointer"
          >
            再読み込み / Reload
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
