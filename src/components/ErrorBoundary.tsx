import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected application error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application ErrorBoundary:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      let displayDetail = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed && typeof parsed.error === 'string') {
          displayDetail = `${parsed.error} (${parsed.operationType || 'operation'} on ${parsed.path || 'database'})`;
        }
      } catch {
        // Not JSON
      }

      return (
        <div className="min-h-screen bg-[#fbfbfb] text-[#121212] flex items-center justify-center p-6">
          <div className="max-w-lg w-full border border-[#e2ddd3] bg-[#f6f4ef] p-8">
            <p className="text-xs font-mono-tabular uppercase tracking-widest text-[#6e6559] mb-3">
              Application Notice
            </p>
            <h1 className="font-display text-2xl font-medium mb-3">
              Something interrupted your session
            </h1>
            <p className="text-sm text-[#4a443c] leading-relaxed mb-6">
              {displayDetail}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#121212] text-[#fbfbfb] text-sm font-medium hover:bg-[#2a2825] transition-colors cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
