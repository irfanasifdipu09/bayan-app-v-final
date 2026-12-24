import React from 'react';
import { RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering issue occurred.',
    };
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="min-h-screen flex items-center justify-center p-6"
          style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
        >
          <div
            className="max-w-md w-full rounded-xl p-8 text-center border"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-hairline)' }}
          >
            <h1 className="font-editorial text-2xl font-medium">Reading session interrupted</h1>
            <p className="mt-3 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {this.state.message}
            </p>
            <p className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
              Your bookmarks, personal notes, and reading streak remain safely stored locally.
            </p>
            <button
              type="button"
              onClick={this.handleReset}
              className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium transition-opacity hover:opacity-90 cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
            >
              <RotateCcw className="w-4 h-4" />
              Resume Reading
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
