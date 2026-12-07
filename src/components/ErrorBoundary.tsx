import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('CareNest ErrorBoundary caught error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      let displayMessage =
        'Something went wrong while syncing your CareNest workspace. Please reload and try again.';
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string };
        if (parsed?.error) {
          displayMessage = parsed.error;
        }
      } catch {
        if (this.state.message && this.state.message.length < 220) {
          displayMessage = this.state.message;
        }
      }

      return (
        <div className="min-h-screen bg-background text-on-background flex items-center justify-center p-6">
          <div className="bg-surface border border-outline-variant rounded-lg p-6 max-w-md w-full flex flex-col gap-4">
            <h1 className="font-headline text-headline-sm text-error">
              Unable to complete workspace request
            </h1>
            <p className="font-body text-body-sm text-on-surface-variant">{displayMessage}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="self-start px-4 py-2 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-hover"
            >
              Reload CareNest
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
