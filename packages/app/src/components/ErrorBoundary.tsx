import { Component, type ReactNode } from 'react';
import { Pictogram } from './Pictogram';

interface ErrorBoundaryProps {
  label: string;
  retryLabel: string;
  children: ReactNode;
}

interface ErrorBoundaryState {
  failed: boolean;
}

/**
 * Keeps a rendering failure in one view from taking down the shell. The
 * fallback is a designed state, consistent with the rest of the system.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { failed: true };
  }

  override render() {
    if (this.state.failed) {
      return (
        <div className="grid h-full place-items-center p-10">
          <div className="plate flex max-w-sm flex-col items-center p-8 text-center">
            <Pictogram name="warning-triangle" size={40} className="text-warn" />
            <p className="mt-4 text-sm text-ink-mute">{this.props.label}</p>
            <button
              type="button"
              className="btn btn-outline mt-5"
              onClick={() => this.setState({ failed: false })}
            >
              {this.props.retryLabel}
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
