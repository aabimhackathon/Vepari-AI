import { Component, type ErrorInfo, type ReactNode } from 'react';

export function LoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="py-20 text-center text-sm text-[#7D622D] dark:text-[#C8A96B]"
    >
      Loading page content…
    </div>
  );
}

interface EmptySearchStateProps {
  readonly query: string;
  readonly onReset: () => void;
}

export function EmptySearchState({ query, onReset }: EmptySearchStateProps) {
  return (
    <div className="border border-[#3B2F2A]/15 dark:border-[#F2E8D6]/15 bg-[#F2E8D6]/50 dark:bg-[#2B221E] p-8 text-center space-y-3 rounded-[4px]">
      <h3 className="text-lg font-semibold text-[#3B2F2A] dark:text-[#F2E8D6]">
        No matching results found
      </h3>
      <p className="text-sm text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
        Nothing in this section matched &ldquo;{query}&rdquo;. Try a broader keyword or clear your filter.
      </p>
      <button
        type="button"
        onClick={onReset}
        className="mt-2 inline-flex items-center justify-center rounded-[4px] border border-[#3B2F2A] dark:border-[#C8A96B] px-5 py-2 text-xs font-semibold text-[#3B2F2A] dark:text-[#F2E8D6] hover:bg-[#3B2F2A] hover:text-[#FAF7F2] dark:hover:bg-[#C8A96B] dark:hover:text-[#1F1815] transition-colors cursor-pointer"
      >
        Clear search
      </button>
    </div>
  );
}

interface BoundaryProps {
  readonly children: ReactNode;
}

interface BoundaryState {
  readonly hasError: boolean;
  readonly isChunkError: boolean;
}

export class SiteErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  public state: BoundaryState = { hasError: false, isChunkError: false };

  public static getDerivedStateFromError(error: Error): BoundaryState {
    const msg = error?.message?.toLowerCase() ?? '';
    const isChunkError =
      msg.includes('failed to fetch dynamically imported module') ||
      msg.includes('importing a module script failed') ||
      msg.includes('loading chunk');
    return { hasError: true, isChunkError };
  }

  public componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error handled gracefully in fallback UI without exposing internal stack traces.
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, isChunkError: false });
  };

  public render() {
    if (this.state.hasError) {
      return (
        <main className="mx-auto max-w-2xl px-6 py-20 space-y-5 text-[#3B2F2A] dark:text-[#F2E8D6]">
          <p className="text-xs font-semibold tracking-wider text-[#9E4C3C] dark:text-[#E28A79]">
            Page unavailable
          </p>
          <h1 className="text-3xl font-semibold">
            {this.state.isChunkError
              ? 'This page module could not be loaded.'
              : 'We encountered an unexpected display error.'}
          </h1>
          <p className="text-[15px] leading-relaxed text-[#3B2F2A]/80 dark:text-[#F2E8D6]/80">
            {this.state.isChunkError
              ? 'A page resource was temporarily unavailable or updated in the background. Try again or reload the window to fetch the latest version.'
              : 'This page could not be rendered cleanly. Reload the browser window or return to the homepage to continue exploring VEPARI AI.'}
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center justify-center rounded-[4px] bg-[#3B2F2A] dark:bg-[#C8A96B] px-5 py-2.5 text-sm font-semibold text-[#FAF7F2] dark:text-[#1F1815] hover:opacity-90 transition-opacity cursor-pointer"
            >
              Try again
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center rounded-[4px] border border-[#3B2F2A]/30 dark:border-[#F2E8D6]/30 px-5 py-2.5 text-sm font-semibold text-[#3B2F2A] dark:text-[#F2E8D6] hover:border-[#7D622D] dark:hover:border-[#C8A96B] transition-colors cursor-pointer"
            >
              Reload page
            </button>
            <a
              href="/"
              className="inline-flex items-center justify-center rounded-[4px] border border-[#3B2F2A]/30 dark:border-[#F2E8D6]/30 px-5 py-2.5 text-sm font-semibold text-[#3B2F2A] dark:text-[#F2E8D6] hover:border-[#7D622D] dark:hover:border-[#C8A96B] transition-colors"
            >
              Return to homepage
            </a>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
