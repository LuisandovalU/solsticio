import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { AppErrorBoundary, hideBootScreen } from './components/AppErrorBoundary';

const rootElement = document.getElementById('root');

function showBootFailure() {
  const boot = document.getElementById('boot');
  const status = boot?.querySelector('[data-boot-status]');
  if (status) status.textContent = 'No se pudo abrir. Recarga la página.';
}

window.addEventListener('error', () => {
  if (rootElement && rootElement.childElementCount === 0) showBootFailure();
});

window.addEventListener('unhandledrejection', () => {
  if (rootElement && rootElement.childElementCount === 0) showBootFailure();
});

if (!rootElement) {
  showBootFailure();
} else {
  createRoot(rootElement).render(
    <StrictMode>
      <AppErrorBoundary>
        <App />
      </AppErrorBoundary>
    </StrictMode>
  );
  requestAnimationFrame(() => hideBootScreen());
}
