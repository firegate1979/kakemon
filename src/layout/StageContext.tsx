import { createContext, useContext, useEffect, useState } from 'react';
import { computeStage, STAGE_H, STAGE_W, type Insets, type StageFit } from './stage';

const DEFAULT_FIT: StageFit = { w: STAGE_W, h: STAGE_H, portrait: false, scale: 1, offsetX: 0, offsetY: 0 };

const StageContext = createContext<StageFit>(DEFAULT_FIT);
export const StageProvider = StageContext.Provider;

/** いまのステージの大きさ・向き（各画面がレイアウトを切りかえるのに使う）。 */
export function useStage(): StageFit {
  return useContext(StageContext);
}

let probe: HTMLDivElement | null = null;

/** env(safe-area-inset-*) を px で読む（見えない要素の padding 経由）。 */
function readInsets(): Insets {
  if (!probe) {
    probe = document.createElement('div');
    probe.className = 'safe-area-probe';
    probe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(probe);
  }
  const cs = getComputedStyle(probe);
  const px = (v: string) => Number.parseFloat(v) || 0;
  return { top: px(cs.paddingTop), right: px(cs.paddingRight), bottom: px(cs.paddingBottom), left: px(cs.paddingLeft) };
}

function measure(): StageFit {
  const bar = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bgm-bar-height')) || 0;
  return computeStage(window.innerWidth, window.innerHeight, readInsets(), bar);
}

/** 画面の大きさ・向きが変わるたびに、ステージを合わせなおす。 */
export function useStageFit(): StageFit {
  const [fit, setFit] = useState(measure);
  useEffect(() => {
    const update = () =>
      setFit((prev) => {
        const next = measure();
        const same =
          prev.w === next.w && prev.h === next.h && prev.scale === next.scale && prev.offsetX === next.offsetX && prev.offsetY === next.offsetY;
        return same ? prev : next;
      });
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    window.visualViewport?.addEventListener('resize', update);
    update();
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      window.visualViewport?.removeEventListener('resize', update);
    };
  }, []);
  return fit;
}

/**
 * 要素の中心（ax, ay で位置を変えられる）を、ステージ座標で返す。
 * たてむきでは要素の位置が画面の高さで変わるので、粒子の出どころは実測する。
 */
export function stagePoint(el: Element | null | undefined, ax = 0.5, ay = 0.5): [number, number] | null {
  const stage = el?.closest('.stage') as HTMLElement | null;
  if (!el || !stage) return null;
  const s = stage.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  const scale = s.width / stage.offsetWidth || 1;
  return [(r.left + r.width * ax - s.left) / scale, (r.top + r.height * ay - s.top) / scale];
}
