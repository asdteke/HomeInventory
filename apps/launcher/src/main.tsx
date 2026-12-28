import React from 'react';
import ReactDOM from 'react-dom/client';
import { initialLocale, loadLocale } from './i18n';
import { lastTheme, systemTheme } from './launcher';
import './styles.css';

// The optional app window loads this same bundle in its sidebar webview.
function isAppSidebar() {
  const internals = (window as Window & {
    __TAURI_INTERNALS__?: { metadata?: { currentWebview?: { label?: string } } };
  }).__TAURI_INTERNALS__;
  const label = internals?.metadata?.currentWebview?.label;
  if (label) return label === 'app-sidebar';
  // Browser preview of the sidebar: http://127.0.0.1:1420/?view=sidebar
  return new URLSearchParams(window.location.search).get('view') === 'sidebar';
}

const sidebar = isAppSidebar();
if (sidebar) {
  // Kenar çubuğu yanındaki uygulamanın temasını izler (AppSidebar).
  document.body.classList.add('app-sidebar-body');
  document.body.dataset.theme = lastTheme();
} else {
  // Launcher penceresinin başlık çubuğu sisteminkidir; içi de sistemi izler.
  const follow = () => { document.body.dataset.theme = systemTheme(); };
  follow();
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', follow);
}

// Each window loads only its own screen and language, before the first paint.
const [View] = await Promise.all([
  sidebar ? import('./AppSidebar').then(module => module.AppSidebar) : import('./App').then(module => module.App),
  loadLocale(initialLocale()),
]);

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <View />
  </React.StrictMode>
);
