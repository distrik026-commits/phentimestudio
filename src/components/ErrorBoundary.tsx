import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Terjadi kesalahan tampilan yang tidak terduga.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('PHENTIME Studio UI error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0B0C0E] text-[#F4F6F8] flex items-center justify-center p-6">
          <div className="max-w-md w-full border border-white/15 bg-[#121418] p-8 space-y-4">
            <p className="text-xs tracking-[0.14em] uppercase text-[#50E8F4]">
              PHENTIME AI Content Studio
            </p>
            <h1 className="font-display text-2xl font-semibold text-[#F4F6F8]">
              Terjadi Kendala Sementara
            </h1>
            <p className="text-sm text-[#98A2B3] leading-relaxed">
              {this.state.message}
            </p>
            <button
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="px-5 py-2.5 bg-[#50E8F4] text-[#0B0C0E] text-sm font-semibold hover:bg-[#7af0f9] cursor-pointer"
            >
              Muat Ulang Tampilan
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
