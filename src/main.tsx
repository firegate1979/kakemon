import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { installInputGuard } from './fx/inputGuard';
import './styles.css';
import './styles-portrait.css';

installInputGuard();

// 開発時だけ: 演出をスローで確認できるように GSAP をコンソールから触れるようにする
if (import.meta.env.DEV) {
  void import('gsap').then((m) => {
    (window as unknown as { gsap: unknown }).gsap = m.default;
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
