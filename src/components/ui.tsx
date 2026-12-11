import { GEM_COLORS, TYPE_COLOR, type MonType } from '../data/monsters';
import type { Mastery } from '../engine/types';
import { useStage } from '../layout/StageContext';

export function MedalIcon({ size = 36 }: { size?: number }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true" className="medal-icon">
      <circle cx={20} cy={20} r={17} fill="#ffd23f" stroke="#b97a00" strokeWidth={3.5} />
      <circle cx={20} cy={20} r={12} fill="none" stroke="#fff3b0" strokeWidth={2} opacity={0.8} />
      <path d="M20 9.500 L23.200 16.300 L30.500 17.100 L25 22 L26.600 29.300 L20 25.500 L13.400 29.300 L15 22 L9.500 17.100 L16.800 16.300 Z" fill="#fff6c2" stroke="#b97a00" strokeWidth={1.5} strokeLinejoin="round" />
    </svg>
  );
}

export function MedalCounter({ value, id }: { value: number; id?: string }) {
  return (
    <div className="medal-counter" id={id}>
      <MedalIcon size={40} />
      <span className="medal-value">{value}</span>
    </div>
  );
}

export function TypeBadge({ type }: { type: MonType }) {
  return (
    <span className="type-badge" style={{ background: TYPE_COLOR[type] }}>
      {type}
    </span>
  );
}

/** 1問ぶんの ほうせき（おぼえ度 0: はいいろ / 1: うすく光る / 2: ぴかぴか）。 */
export function Gem({ index, level, size = 44, pulse = false }: { index: number; level: Mastery; size?: number; pulse?: boolean }) {
  const color = GEM_COLORS[index];
  return (
    <svg viewBox="0 0 44 44" width={size} height={size} className={`gem-icon gem-lv${level}${pulse ? ' gem-pulse' : ''}`} aria-hidden="true">
      <path
        d="M22 3 L39 22 L22 41 L5 22 Z"
        fill={level === 0 ? '#c9c3d6' : color}
        opacity={level === 1 ? 0.55 : 1}
        stroke="#241445"
        strokeWidth={3.5}
        strokeLinejoin="round"
      />
      {level >= 1 && <path d="M22 3 L30 22 L22 41 L14 22 Z" fill="#fff" opacity={level === 2 ? 0.4 : 0.25} />}
      {level === 2 && (
        <g fill="#fff">
          <path d="M13 13 L15 17 L19 19 L15 21 L13 25 L11 21 L7 19 L11 17 Z" transform="translate(1 -6) scale(0.800)" />
          <circle cx={30} cy={29} r={2} />
        </g>
      )}
    </svg>
  );
}

export function Stars({ count, max = 5, size = 26 }: { count: number; max?: number; size?: number }) {
  return (
    <span className="stars" aria-label={`キズナ ${count}`}>
      {Array.from({ length: max }, (_, i) => (
        <svg key={i} viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
          <path
            d="M12 2 L15 8.800 L22.300 9.600 L16.800 14.500 L18.400 21.700 L12 18 L5.600 21.700 L7.200 14.500 L1.700 9.600 L9 8.800 Z"
            fill={i < count ? '#ffd23f' : 'rgba(255,255,255,0.35)'}
            stroke="#241445"
            strokeWidth={2}
            strokeLinejoin="round"
          />
        </svg>
      ))}
    </span>
  );
}

/** しまの背景（そら・うみ・しま）。variant で色あいを変える。 */
export function Backdrop({ variant = 'day' }: { variant?: 'day' | 'battle' | 'boss' | 'night' | 'pond' }) {
  const { w, h, portrait } = useStage();
  return (
    <div className={`backdrop backdrop-${variant}`} aria-hidden="true">
      {/* たてむきは 絵をつぶさず、まんなかを切り出して下にそろえる */}
      <svg viewBox="0 0 1024 768" width={w} height={h} preserveAspectRatio={portrait ? 'xMidYMax slice' : 'none'}>
        <g className="bd-clouds" fill="#fff" opacity={0.85}>
          <path d="M90 120 a34 34 0 0 1 62 -16 a28 28 0 0 1 50 16 a22 22 0 0 1 -6 42 h-100 a24 24 0 0 1 -6 -42 z" />
          <path d="M700 90 a30 30 0 0 1 56 -14 a26 26 0 0 1 46 14 a20 20 0 0 1 -6 38 h-92 a22 22 0 0 1 -4 -38 z" />
          <path d="M420 190 a22 22 0 0 1 42 -10 a20 20 0 0 1 34 10 a15 15 0 0 1 -4 28 h-68 a16 16 0 0 1 -4 -28 z" opacity={0.7} />
        </g>
        <path className="bd-hill-far" d="M0 520 C120 430 240 440 360 500 C470 420 620 400 760 480 C860 430 960 440 1024 480 V768 H0 Z" />
        <path className="bd-hill-near" d="M0 600 C160 530 330 540 520 590 C700 540 880 540 1024 590 V768 H0 Z" />
        <path className="bd-ground" d="M0 660 C200 630 420 640 620 656 C800 640 920 640 1024 652 V768 H0 Z" />
      </svg>
    </div>
  );
}
