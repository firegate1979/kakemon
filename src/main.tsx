import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { installInputGuard } from './fx/inputGuard';
import { installPwaUpdates } from './pwaUpdates';
import './styles.css';
import './styles-portrait.css';
import './styles-party.css';
import './styles-daily.css';
import './styles-rpg.css';
import './styles-phase1.css';
import './styles-phase2.css';
import './styles-quest.css';
import './styles-phase3.css';
import './styles-wall.css';
import './styles-home.css';
import './styles-sugoroku.css';
import './styles-roster.css';
import './styles-skills.css';
import './styles-shinwa.css';
import './styles-continent.css';
import './styles-world-map.css';
import './styles-shop.css';
import './styles-division.css';
import './styles-challenge.css';
import './styles-mastery.css';
import './styles-advanced.css';
import './styles-bgm.css';

installInputGuard();
if (import.meta.env.PROD) installPwaUpdates();

// 開発時だけ: 演出をスローで確認できるように GSAP をコンソールから触れるようにする
if (import.meta.env.DEV) {
  void import('gsap').then((m) => {
    (window as unknown as { gsap: unknown }).gsap = m.default;
  });
  // 開発時だけ: 画面の切りかえ・セーブの書きかえを コンソールから できるようにする
  void import('./store/gameStore').then((m) => {
    (window as unknown as { useGame: unknown }).useGame = m.useGame;
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
