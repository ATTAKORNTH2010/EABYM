import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

/** Set in webpack.config.cjs: true on Previews and in development, never in Production */
declare const SAMPLE_SCREENS: boolean;

async function start() {
  // Where this is false, the build leaves out the sample data altogether
  const sample = SAMPLE_SCREENS ? await import('./sample') : null;

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App sample={sample} />
    </StrictMode>
  );
}

void start();
