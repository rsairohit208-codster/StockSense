import React, { Component, type ErrorInfo, type ReactNode } from 'react';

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
      message: error.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('StockSense ErrorBoundary:', error, errorInfo);
  }

  private handleReload = () => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      if (this.state.message.includes('permission') || this.state.message.includes('Missing or insufficient')) {
        friendly = 'You do not have permission to view or change this record. Please verify your workspace role or sign in with an authorized account.';
      }
      if (this.state.message.includes('Quota exceeded')) {
        friendly = 'Daily database quota has been reached. Quota resets daily at midnight Pacific.';
      }

      return (
        <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E2E6EC] rounded-xl p-8">
            <h1 className="text-xl font-semibold text-[#111827] mb-2">Something interrupted this view</h1>
            <p className="text-sm text-[#4B5563] leading-relaxed mb-6">{friendly}</p>
            <div className="flex items-center gap-3">
              <button
                onClick={this.handleReload}
                className="px-4 py-2 text-sm font-medium text-white bg-[#0F4C5C] rounded-lg hover:bg-[#0A3642] transition-colors cursor-pointer"
              >
                Reload Application
              </button>
              <button
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="px-4 py-2 text-sm font-medium text-[#374151] bg-white border border-[#CDD4DE] rounded-lg hover:bg-[#F1F3F6] transition-colors cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
