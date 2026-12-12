import { GEM_COLORS, RARITY_LABEL, ROLE_NAME, roleShort, roleText, TYPE_COLOR, type MonType, type Rarity, type Role, type RoleKind } from '../data/monsters';
import type { IslandTheme } from '../data/stages';
import { unitOf } from '../engine/scale';
import type { Mastery } from '../engine/types';
import { useStage } from '../layout/StageContext';
import { useGame } from '../store/gameStore';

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

/** 小さい まるの 中の しるし（ほのお・くさ・みず・ひかり・やみ）。字が 入らない 大きさの時に つかう。 */
const TYPE_ICON: Record<MonType, string> = {
  ほのお: 'M12.5 2c.8 3.6 5.5 6 5.5 11.2a6 6 0 0 1-12 0c0-2.4 1.1-4.2 2.4-5.4.2 1.9.9 3 2 3.3C10.200 7.800 10.700 4.900 12.500 2z',
  くさ: 'M4.500 19.500C4.500 10.500 10.500 4.500 20 4.500c0 9.500-6 15-15.500 15zM7.500 16.500l6.500-6.500',
  みず: 'M12 2.500c4.200 5 6.500 8.300 6.500 11.500a6.500 6.500 0 0 1-13 0c0-3.200 2.300-6.500 6.500-11.500z',
  ひかり: 'M12 2.500l2.700 6.300 6.800.600-5.200 4.500 1.600 6.700L12 17l-5.900 3.600 1.600-6.700-5.200-4.500 6.800-.600z',
  やみ: 'M15.500 3a9.200 9.200 0 1 0 5.500 13.800A7.600 7.600 0 0 1 15.500 3z',
};

/** ぞくせいの まる（アイコン / 文字）。 */
export function TypeDot({ type, size = 30, iconOnly = false }: { type: MonType; size?: number; iconOnly?: boolean }) {
  const showIcon = iconOnly || size < 44;
  return (
    <span
      className="type-dot"
      style={{ background: TYPE_COLOR[type], width: size, height: size, fontSize: Math.round(size * (type.length >= 3 ? 0.28 : 0.36)) }}
      aria-label={type}
    >
      {showIcon ? (
        <svg viewBox="0 0 24 24" width={Math.round(size * 0.62)} height={Math.round(size * 0.62)} aria-hidden="true">
          <path d={TYPE_ICON[type]} fill="#fff" stroke="#fff" strokeWidth="1.2" strokeLinejoin="round" strokeLinecap="round" fillRule="evenodd" />
        </svg>
      ) : (
        type
      )}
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

/** レア度の ★（1〜4）。★3 は にじ色、★4 でんせつは おうごんに 光る。 */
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
  // 数字は いま いる しまの たんい（5のしまなら +10、2のしまなら +4）
  const unit = useGame((s) => unitOf(s.save.currentDan));
  return (
    <span className="skill-chips">
      {roles.map((r) => (
        <span key={r.kind} className={`skill-chip skill-chip-${r.kind}`}>
          <RoleIcon kind={r.kind} size={size} />
          {full && <span className="skill-chip-name">{ROLE_NAME[r.kind]}</span>}
          <b>{roleShort(r, unit)}</b>
        </span>
      ))}
    </span>
  );
}

/**
 * カードの「つよさバッジ」: いちばんの ロールを 絵と 数字で 大きく（⚔+15 / ❤+40 / 🛡−10 / ✨+2）。
 * ★3 の 2つめの ロールは 小さい まるで そえる。ぬし（4つ ぜんぶ）は 絵を 4つ ならべる。
 * 色は ロールごとに きまっている（こうげき＝だいだい・たいりょく＝ピンク・ぼうぎょ＝あお・ひっさつ＝きいろ）。
 */
export function PowerBadge({ roles, size = 18 }: { roles: Role[]; size?: number }) {
  const unit = useGame((s) => unitOf(s.save.currentDan));
  if (roles.length === 0) return null;
  if (roles.length > 2) {
    return (
      <span className="power-badge power-badge-all" aria-label="ぜんぶの ちからを もっている">
        {roles.map((r) => (
          <RoleIcon key={r.kind} kind={r.kind} size={size - 3} />
        ))}
      </span>
    );
  }
  const [main, sub] = roles;
  const text = roleShort(main, unit);
  return (
    <span className={`power-badge power-badge-${main.kind}${text.length >= 4 ? ' power-badge-long' : ''}${main.level >= 4 ? ' power-badge-legend' : ''}`} aria-label={`${ROLE_NAME[main.kind]} ${text}${sub ? `、${ROLE_NAME[sub.kind]} ${roleShort(sub, unit)}` : ''}`}>
      <RoleIcon kind={main.kind} size={size} />
      <b>{text}</b>
      {sub && (
        <span className={`power-badge-sub power-badge-sub-${sub.kind}`}>
          <RoleIcon kind={sub.kind} size={size - 4} />
        </span>
      )}
    </span>
  );
}

/** ロールの せつめい（1ぎょうずつ）。 */
export function RoleList({ roles, size = 26 }: { roles: Role[]; size?: number }) {
  const unit = useGame((s) => unitOf(s.save.currentDan));
  return (
    <ul className="skill-list">
      {roles.map((r) => (
        <li key={r.kind}>
          <RoleIcon kind={r.kind} size={size} />
          <span>{roleText(r, unit)}</span>
        </li>
      ))}
    </ul>
  );
}

/** みつばの かたちの 木（みつばの もり）。 */
function CloverTree({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x={-7} y={-40} width={14} height={60} rx={5} className="bd-trunk" />
      <circle cx={-26} cy={-58} r={30} className="bd-leaf-b" />
      <circle cx={26} cy={-58} r={30} className="bd-leaf-b" />
      <circle cx={0} cy={-94} r={32} className="bd-leaf-a" />
      <circle cx={-10} cy={-102} r={9} fill="#fff" opacity={0.22} />
    </g>
  );
}

/** みつば（3まいの はっぱ）。 */
function Clover({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} className="bd-clover">
      <path d="M0 0 V22" fill="none" strokeWidth={4} strokeLinecap="round" />
      <circle cx={0} cy={-12} r={10} />
      <circle cx={-11} cy={4} r={10} />
      <circle cx={11} cy={4} r={10} />
    </g>
  );
}

/** しまごとの けしき（とおくの 山の うしろ）。 */
function SceneBack({ theme }: { theme: IslandTheme }) {
  if (theme === 'mori') {
    const trees: [number, number, number][] = [
      [90, 478, 0.9],
      [185, 462, 1.05],
      [280, 474, 0.85],
      [452, 462, 0.95],
      [552, 440, 1.1],
      [656, 448, 0.9],
      [822, 472, 0.95],
      [908, 456, 1.05],
      [996, 476, 0.85],
    ];
    return (
      <g className="bd-scene">
        {trees.map(([x, y, s]) => (
          <CloverTree key={x} x={x} y={y} s={s} />
        ))}
      </g>
    );
  }
  if (theme === 'kazan') {
    // けむりは 3つ、火の こは 10こ（じゅうじゅう）
    const embers: [number, number][] = [
      [436, 250],
      [470, 206],
      [498, 248],
      [520, 180],
      [548, 236],
      [574, 200],
      [604, 252],
      [454, 160],
      [590, 150],
      [522, 120],
    ];
    return (
      <g className="bd-scene">
        <g className="bd-smoke">
          <circle cx={500} cy={236} r={26} />
          <circle cx={536} cy={196} r={32} />
          <circle cx={584} cy={150} r={38} />
        </g>
        <path className="bd-volcano" d="M250 560 L446 306 Q470 286 500 300 Q522 288 544 300 Q572 286 596 306 L792 560 Z" />
        <path className="bd-volcano-shade" d="M544 300 Q572 286 596 306 L792 560 H640 Z" />
        <path className="bd-lava" d="M470 300 Q520 318 572 300 Q560 326 548 322 Q540 372 556 418 Q548 436 536 416 Q522 370 524 330 Q512 340 506 328 Q500 372 478 408 Q464 418 468 396 Q488 350 484 318 Q474 316 470 300 Z" />
        <g className="bd-ember">
          {embers.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 6 : 4.5} />
          ))}
        </g>
      </g>
    );
  }
  if (theme === 'hama') {
    return (
      <g className="bd-scene">
        <circle cx={850} cy={150} r={52} className="bd-sun" />
        <path className="bd-sea" d="M0 452 H1024 V768 H0 Z" />
        <path className="bd-sea-light" d="M0 452 H1024 V480 H0 Z" />
        {/* ふたごの いわ（同じ かたちが 2つ） */}
        {[402, 548].map((x) => (
          <g key={x} transform={`translate(${x} 0)`}>
            <path className="bd-rock" d="M-58 520 Q-50 396 -8 384 Q40 380 54 520 Z" />
            <path className="bd-rock-light" d="M-34 470 Q-30 410 -8 398 Q-4 430 -14 470 Z" />
            <path className="bd-foam" d="M-70 520 Q-36 506 0 520 Q36 506 66 520" />
          </g>
        ))}
        <g className="bd-foam">
          <path d="M80 500 q22 -12 44 0 q22 12 44 0" />
          <path d="M760 512 q22 -12 44 0 q22 12 44 0" />
          <path d="M220 548 q22 -12 44 0 q22 12 44 0" />
          <path d="M880 566 q22 -12 44 0 q22 12 44 0" />
        </g>
      </g>
    );
  }
  if (theme === 'oka') return <circle cx={180} cy={150} r={50} className="bd-sun" />;
  return null;
}

/** しまごとの けしき（とおくの 山の 上）。 */
function SceneMid({ theme }: { theme: IslandTheme }) {
  if (theme === 'oka') {
    // いっぽんすぎ: おかの てっぺんに 1本だけ
    return (
      <g className="bd-scene">
        <rect x={562} y={396} width={20} height={56} rx={6} className="bd-trunk" />
        <path className="bd-leaf-b" d="M572 300 L654 420 H490 Z" />
        <path className="bd-leaf-a" d="M572 244 L640 352 H504 Z" />
        <path className="bd-leaf-b" d="M572 196 L626 290 H518 Z" />
        <path className="bd-leaf-a" d="M572 196 L596 238 H548 Z" opacity={0.6} />
      </g>
    );
  }
  return null;
}

/** しまごとの けしき（いちばん てまえ）。 */
function SceneFront({ theme }: { theme: IslandTheme }) {
  if (theme === 'mori') {
    return (
      <g className="bd-scene">
        <Clover x={70} y={640} s={1.2} />
        <Clover x={338} y={626} />
        <Clover x={700} y={634} s={1.1} />
        <Clover x={950} y={628} s={1.3} />
      </g>
    );
  }
  if (theme === 'oka') {
    return (
      <g className="bd-scene bd-flower">
        {[60, 250, 420, 760, 930].map((x, i) => (
          <circle key={x} cx={x} cy={628 + (i % 2) * 14} r={7} />
        ))}
      </g>
    );
  }
  return null;
}

/**
 * しまの背景（そら・うみ・しま）。variant で色あいを変える。
 * theme を わたすと その しまの けしきに なる（おか・はま・かざん・もり。5のしまと わたさない時は いつもの けしき）。
 */
export function Backdrop({
  variant = 'day',
  theme,
}: {
  variant?: 'day' | 'battle' | 'boss' | 'night' | 'pond';
  theme?: IslandTheme;
}) {
  const { w, h, portrait } = useStage();
  const scene = theme && theme !== 'hoshi' && theme !== 'moya' ? theme : null;
  return (
    <div className={`backdrop backdrop-${variant}${scene ? ` bd-theme bd-theme-${scene}` : ''}`} aria-hidden="true">
      {/* たてむきは 絵をつぶさず、まんなかを切り出して下にそろえる */}
      <svg viewBox="0 0 1024 768" width={w} height={h} preserveAspectRatio={portrait ? 'xMidYMax slice' : 'none'}>
        <g className="bd-clouds" fill="#fff" opacity={0.85}>
          <path d="M90 120 a34 34 0 0 1 62 -16 a28 28 0 0 1 50 16 a22 22 0 0 1 -6 42 h-100 a24 24 0 0 1 -6 -42 z" />
          <path d="M700 90 a30 30 0 0 1 56 -14 a26 26 0 0 1 46 14 a20 20 0 0 1 -6 38 h-92 a22 22 0 0 1 -4 -38 z" />
          <path d="M420 190 a22 22 0 0 1 42 -10 a20 20 0 0 1 34 10 a15 15 0 0 1 -4 28 h-68 a16 16 0 0 1 -4 -28 z" opacity={0.7} />
        </g>
        {scene && <SceneBack theme={scene} />}
        <path className="bd-hill-far" d="M0 520 C120 430 240 440 360 500 C470 420 620 400 760 480 C860 430 960 440 1024 480 V768 H0 Z" />
        {scene && <SceneMid theme={scene} />}
        <path className="bd-hill-near" d="M0 600 C160 530 330 540 520 590 C700 540 880 540 1024 590 V768 H0 Z" />
        <path className="bd-ground" d="M0 660 C200 630 420 640 620 656 C800 640 920 640 1024 652 V768 H0 Z" />
        {scene && <SceneFront theme={scene} />}
      </svg>
    </div>
  );
}
