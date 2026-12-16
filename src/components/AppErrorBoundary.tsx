import { Component, type ErrorInfo, type ReactNode } from 'react';

interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  failed: boolean;
}

export function hideBootScreen() {
  document.getElementById('boot')?.remove();
}

export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    hideBootScreen();
    console.error('SaveOurDate no pudo dibujar la página', error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <main
        style={{
          minHeight: '100dvh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '14px',
          padding: '32px',
          background: '#090c14',
          color: '#f4efe4',
          textAlign: 'center',
          fontFamily: 'Outfit, -apple-system, sans-serif',
        }}
      >
        <p style={{ margin: 0, fontSize: '28px', letterSpacing: '0.04em' }}>SaveOurDate</p>
        <p style={{ margin: 0, maxWidth: '22rem', lineHeight: 1.45, opacity: 0.78 }}>
          No se pudo abrir el árbol en este dispositivo. Recarga la página para intentarlo de nuevo.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          style={{
            marginTop: '8px',
            border: 0,
            borderRadius: '999px',
            padding: '10px 18px',
            background: '#f4efe4',
            color: '#090c14',
            fontSize: '14px',
          }}
        >
          Recargar
        </button>
      </main>
    );
  }
}
