import { GEM_COLORS, RARITY_LABEL, ROLE_NAME, roleShort, roleText, TYPE_COLOR, type MonType, type Rarity, type Role, type RoleKind } from '../data/monsters';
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

const STAR_PATH = 'M12 2 L15 8.800 L22.300 9.600 L16.800 14.500 L18.400 21.700 L12 18 L5.600 21.700 L7.200 14.500 L1.700 9.600 L9 8.800 Z';

/** レア度の ★（1〜3）。★3 は にじ色に光る。 */
export function RarityStars({ rarity, size = 22, lit = rarity, label = false }: { rarity: Rarity; size?: number; lit?: number; label?: boolean }) {
  return (
    <span className={`rarity rarity-${rarity}`} aria-label={`★${rarity} ${RARITY_LABEL[rarity]}`}>
      {Array.from({ length: rarity }, (_, i) => (
        <svg key={i} viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className={i < lit ? 'rarity-star rarity-star-on' : 'rarity-star'}>
          <path d={STAR_PATH} strokeWidth={2.2} strokeLinejoin="round" />
        </svg>
      ))}
      {label && <span className="rarity-label">{RARITY_LABEL[rarity]}</span>}
    </span>
  );
}

/** キズナ（かぶり）の ハート。レア度の★と まぎれないように ハートにする。 */
export function Hearts({ count, max = 5, size = 24 }: { count: number; max?: number; size?: number }) {
  return (
    <span className="hearts" aria-label={`キズナ ${count}`}>
      {Array.from({ length: max }, (_, i) => (
        <svg key={i} viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
          <path
            d="M12 21 C4 15 2 11 2 7.500 A5 5 0 0 1 12 6 A5 5 0 0 1 22 7.500 C22 11 20 15 12 21 Z"
            fill={i < count ? '#ff6f91' : 'rgba(255,255,255,0.35)'}
            stroke="#241445"
            strokeWidth={2}
            strokeLinejoin="round"
          />
        </svg>
      ))}
    </span>
  );
}

export function ShieldIcon({ size = 28 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className="skill-icon">
      <path d="M12 2 L21 5 V11.500 C21 17 17 20.500 12 22.500 C7 20.500 3 17 3 11.500 V5 Z" fill="#6ac6ff" stroke="#241445" strokeWidth={2.2} strokeLinejoin="round" />
      <path d="M12 5 L18 7 V11.500 C18 15 15.500 17.500 12 19 Z" fill="#fff" opacity={0.45} />
    </svg>
  );
}

/** ⚔ こうげき（けん）。 */
export function SwordIcon({ size = 28 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className="skill-icon">
      <path d="M20.500 2.500 L21.500 3.500 L21 8 L11 18 L6 13 L16 3 Z" fill="#e9f1ff" stroke="#241445" strokeWidth={2.2} strokeLinejoin="round" />
      <path d="M17 5 L8.500 13.500" stroke="#9db7e8" strokeWidth={1.6} strokeLinecap="round" />
      <path d="M4.500 11.500 L12.500 19.500" stroke="#241445" strokeWidth={5} strokeLinecap="round" />
      <path d="M4.500 11.500 L12.500 19.500" stroke="#ffb347" strokeWidth={2.4} strokeLinecap="round" />
      <path d="M7 17 L3.500 20.500" stroke="#241445" strokeWidth={5.4} strokeLinecap="round" />
      <path d="M7 17 L3.500 20.500" stroke="#ff7043" strokeWidth={2.6} strokeLinecap="round" />
    </svg>
  );
}

/** ❤ たいりょく（げんき）。 */
export function HeartIcon({ size = 28 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className="skill-icon">
      <path
        d="M12 21 C4 15 2 11 2 7.500 A5 5 0 0 1 12 6 A5 5 0 0 1 22 7.500 C22 11 20 15 12 21 Z"
        fill="#ff6f91"
        stroke="#241445"
        strokeWidth={2.2}
        strokeLinejoin="round"
      />
      <path d="M6.500 6.500 A2.600 2.600 0 0 0 5 9.500" fill="none" stroke="#fff" strokeWidth={1.8} strokeLinecap="round" opacity={0.85} />
    </svg>
  );
}

/** ✨ ひっさつ（きらめき）。 */
export function SparkIcon({ size = 28 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className="skill-icon">
      <path d="M11 2 L13.500 8.500 L20 11 L13.500 13.500 L11 20 L8.500 13.500 L2 11 L8.500 8.500 Z" fill="#ffd23f" stroke="#241445" strokeWidth={2.2} strokeLinejoin="round" />
      <path d="M19 15.500 L20 18 L22.500 19 L20 20 L19 22.500 L18 20 L15.500 19 L18 18 Z" fill="#fff7ae" stroke="#241445" strokeWidth={1.4} strokeLinejoin="round" />
    </svg>
  );
}

/** 👑 ノーダウンおうかん。 */
export function CrownIcon({ size = 28 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className="skill-icon">
      <path d="M3 18.500 L2 7 L7.500 11.500 L12 4 L16.500 11.500 L22 7 L21 18.500 Z" fill="#ffd23f" stroke="#241445" strokeWidth={2.2} strokeLinejoin="round" />
      <path d="M3.500 21 H20.500" stroke="#241445" strokeWidth={2.6} strokeLinecap="round" />
      <circle cx={12} cy={14} r={1.9} fill="#ff6f91" stroke="#241445" strokeWidth={1.2} />
    </svg>
  );
}

/** バッグ（ぼうけんで なかまに なった子が 入る）。 */
export function BagIcon({ size = 44 }: { size?: number }) {
  return (
    <svg viewBox="0 0 44 44" width={size} height={size} aria-hidden="true" className="bag-icon">
      <path d="M15 12 C15 4 29 4 29 12" fill="none" stroke="#241445" strokeWidth={3.5} strokeLinecap="round" />
      <path d="M8 15 H36 L39 35 C39 39 36 41 32 41 H12 C8 41 5 39 5 35 Z" fill="#ffb86b" stroke="#241445" strokeWidth={3.5} strokeLinejoin="round" />
      <path d="M8 15 H36 L36.800 21 H7.200 Z" fill="#ff8f5a" stroke="#241445" strokeWidth={3} strokeLinejoin="round" />
      <path d="M22 26 L23.800 29.800 L28 30.300 L24.900 33.100 L25.800 37.200 L22 35.100 L18.200 37.200 L19.100 33.100 L16 30.300 L20.200 29.800 Z" fill="#fff6c2" stroke="#241445" strokeWidth={1.6} strokeLinejoin="round" />
    </svg>
  );
}

export function RoleIcon({ kind, size = 28 }: { kind: RoleKind; size?: number }) {
  if (kind === 'atk') return <SwordIcon size={size} />;
  if (kind === 'hp') return <HeartIcon size={size} />;
  if (kind === 'def') return <ShieldIcon size={size} />;
  return <SparkIcon size={size} />;
}

/** ロールの ふだ（アイコン＋「+10」）。full で ロールの名前も出す。 */
export function RoleChips({ roles, size = 26, full = false }: { roles: Role[]; size?: number; full?: boolean }) {
  return (
    <span className="skill-chips">
      {roles.map((r) => (
        <span key={r.kind} className={`skill-chip skill-chip-${r.kind}`}>
          <RoleIcon kind={r.kind} size={size} />
          {full && <span className="skill-chip-name">{ROLE_NAME[r.kind]}</span>}
          <b>{roleShort(r)}</b>
        </span>
      ))}
    </span>
  );
}

/** ロールの せつめい（1ぎょうずつ）。 */
export function RoleList({ roles, size = 26 }: { roles: Role[]; size?: number }) {
  return (
    <ul className="skill-list">
      {roles.map((r) => (
        <li key={r.kind}>
          <RoleIcon kind={r.kind} size={size} />
          <span>{roleText(r)}</span>
        </li>
      ))}
    </ul>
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
