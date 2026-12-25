import { Component, ErrorInfo, ReactNode } from 'react';
import { TRANSLATIONS } from '../i18n/translations';
import { readStoredLocale } from '../i18n/types';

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
    const dict = TRANSLATIONS[readStoredLocale()];
    let displayMessage = error.message || dict['error.title'];
    try {
      if (displayMessage.startsWith('{')) {
        const parsed = JSON.parse(displayMessage) as {
          operationType?: string;
          path?: string | null;
          error?: string;
        };
        if (parsed.operationType) {
          displayMessage = `Firestore ${parsed.operationType}${parsed.path ? ` (${parsed.path})` : ''}: ${parsed.error || 'Permission denied'}`;
        }
      }
    } catch {
      // Keep fallback message
    }
    return {
      hasError: true,
      message: displayMessage,
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application ErrorBoundary:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  public render() {
    if (this.state.hasError) {
      const dict = TRANSLATIONS[readStoredLocale()];
      return (
        <div className="min-h-screen bg-[#F7F9FC] text-[#1E293B] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E2E8F0] shadow-sm rounded-2xl p-8 space-y-5">
            <h1 className="font-display text-2xl font-bold text-[#142B4A]">
              {dict['error.title']}
            </h1>
            <p className="text-[#1E293B] leading-relaxed">
              {dict['error.desc']}
            </p>
            <div className="p-3.5 bg-[#FEF2F2] border border-[#FECACA] rounded-lg text-xs text-[#DC2626] break-words font-mono">
              {this.state.message}
            </div>
            <button
              type="button"
              onClick={this.handleReset}
              className="px-5 py-2.5 min-h-[44px] bg-[#142B4A] hover:bg-[#0F223B] text-white font-semibold rounded-lg transition-colors cursor-pointer"
            >
              {dict['common.retry']}
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
