import '@fontsource-variable/archivo/wght.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './shared/base.css';
import { App } from './App';
import { applySavedTheme } from './shared/theme';

applySavedTheme();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
