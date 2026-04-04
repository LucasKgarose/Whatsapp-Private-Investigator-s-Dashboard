import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  fallback?: ReactNode;
  fallbackRender?: (error: Error, retry: () => void) => ReactNode;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    this.props.onError?.(error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError && this.state.error) {
      if (this.props.fallbackRender) {
        return this.props.fallbackRender(this.state.error, this.handleRetry);
      }

      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div data-testid="error-boundary-fallback" role="alert" style={{ padding: "1rem", border: "1px solid #e53e3e", borderRadius: "4px", backgroundColor: "#fff5f5" }}>
          <h3 style={{ color: "#e53e3e", margin: "0 0 0.5rem" }}>Something went wrong</h3>
          <p style={{ margin: "0 0 0.5rem" }}>{this.state.error.message}</p>
          <button type="button" onClick={this.handleRetry} data-testid="error-boundary-retry">
            Retry
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
