import { Component, type ReactNode } from "react";

export class ErrorBoundary extends Component<{ children: ReactNode }, { error?: Error }> {
  state: { error?: Error } = {};
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="mx-auto max-w-md px-6 pt-32 text-center">
        <h1 className="text-xl font-semibold tracking-tight">Something broke on this screen.</h1>
        <p className="mt-2 text-sm text-faint">Your saved campaigns are safe on the server.</p>
        <button className="pressable mt-5 h-9 rounded-full bg-foreground px-4 text-sm font-medium text-background" onClick={() => location.reload()}>
          Reload
        </button>
      </main>
    );
  }
}
