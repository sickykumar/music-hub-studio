import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  componentDidCatch(error, errorInfo) {
    this.setState({
      hasError: true,
      error: error,
      errorInfo: errorInfo
    });
    console.error("ErrorBoundary caught an error", error, errorInfo);
  }

  handleRedirect = () => {
    // Reset boundary state and redirect to Home
    this.setState({ hasError: false, error: null, errorInfo: null });
    window.location.hash = '#/home';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="relative p-8 bg-[#07060d] text-rose-300 font-mono h-screen overflow-auto select-text flex flex-col gap-6">
          <div
            className="pointer-events-none absolute -top-32 left-1/2 h-72 w-[40rem] -translate-x-1/2 rounded-full opacity-25 blur-[120px]"
            style={{ background: 'linear-gradient(90deg,#ef4444,#f43f5e,#fb923c)' }}
          />
          <div className="relative flex items-center justify-between gap-4 border-b border-rose-500/20 pb-5">
            <div>
              <h2 className="text-2xl font-black tracking-tight text-white font-sans">Something went wrong while rendering</h2>
              <p className="text-sm text-zinc-400 font-sans mt-1.5">The screen crashed. Go back home to continue, and share the details below if it keeps happening.</p>
            </div>
            <button
              onClick={this.handleRedirect}
              className="px-5 py-3 rounded-2xl bg-gradient-to-br from-orange-400 via-rose-500 to-fuchsia-600 text-white text-sm font-bold font-sans transition-all active:scale-95 shadow-[0_12px_30px_-8px_rgba(244,63,94,0.7)] cursor-pointer whitespace-nowrap"
            >
              Go to Home Page
            </button>
          </div>

          <div className="relative space-y-4">
            <pre className="bg-black/50 p-5 rounded-2xl border border-rose-500/25 whitespace-pre-wrap text-sm leading-relaxed">
              {this.state.error && this.state.error.toString()}
              {"\\n\\n"}
              {this.state.error && this.state.error.stack}
            </pre>
            <pre className="bg-black/50 p-5 rounded-2xl border border-white/10 whitespace-pre-wrap text-xs text-zinc-400 leading-relaxed">
              {this.state.errorInfo && this.state.errorInfo.componentStack}
            </pre>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
