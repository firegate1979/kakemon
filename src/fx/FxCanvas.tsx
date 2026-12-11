import { useEffect, useRef } from 'react';
import { useStage } from '../layout/StageContext';
import { useGame } from '../store/gameStore';
import { ParticleSystem, setParticleSystem, fx } from './particles';

/** ステージ全体にかぶさる粒子用キャンバス（タップは素通し）。 */
export function FxCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduced = useGame((s) => s.save.reducedFx);
  const { w, h } = useStage();
  const sizeRef = useRef({ w, h });
  sizeRef.current = { w, h };

  useEffect(() => {
    if (!ref.current) return;
    let system: ParticleSystem | null = null;
    try {
      system = new ParticleSystem(ref.current, sizeRef.current.w, sizeRef.current.h);
    } catch {
      system = null; // キャンバスが使えない端末でも、あそびは続けられる
    }
    setParticleSystem(system);
    return () => {
      system?.destroy();
      setParticleSystem(null);
    };
  }, []);

  useEffect(() => {
    const s = fx();
    if (s) s.reduced = reduced;
  }, [reduced]);

  // 向きが変わったら、キャンバスもステージと同じ大きさにする
  useEffect(() => {
    fx()?.resize(w, h);
  }, [w, h]);

  return <canvas ref={ref} className="fx-canvas" style={{ width: w, height: h }} aria-hidden="true" />;
}
