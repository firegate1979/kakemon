import { GEM_COLORS, RARITY_LABEL, ROLE_NAME, roleShort, roleText, TYPE_COLOR, type MonType, type Rarity, type Role, type RoleKind } from '../data/monsters';
import type { IslandTheme } from '../data/stages';
import { pursuitOf, roleOf } from '../engine/party';
import { monsterPower, unitOf } from '../engine/scale';
import { skillChargeText, skillOf, skillShortDesc } from '../engine/skills';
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
    <span className="medal-counter" id={id}>
      <MedalIcon size={40} />
      <span className="medal-value">{value}</span>
    </span>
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

function memberRoleShort(role: Role, unit: number, monId?: string, plus = 0): string {
  if (!monId) return roleShort(role, unit);
  return (role.kind === 'def' ? '−' : '+') + roleOf(monId, role.kind, undefined, unit, plus);
}

/** ロールの ふだ（アイコン＋「+10」）。full で ロールの名前も出す。 */
export function RoleChips({ roles, size = 26, full = false, monId }: { roles: Role[]; size?: number; full?: boolean; monId?: string }) {
  // 数字は いま いる しまの たんい（5のしまなら +10、2のしまなら +4）
  const unit = useGame((s) => unitOf(s.save.currentDan));
  const plus = useGame((s) => monId ? s.save.plus[monId] ?? 0 : 0);
  return (
    <span className="skill-chips">
      {roles.map((r) => (
        <span key={r.kind} className={`skill-chip skill-chip-${r.kind}`}>
          <RoleIcon kind={r.kind} size={size} />
          {full && <span className="skill-chip-name">{ROLE_NAME[r.kind]}</span>}
          <b>{memberRoleShort(r, unit, monId, plus)}</b>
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
export function PowerBadge({ roles, size = 18, monId }: { roles: Role[]; size?: number; monId?: string }) {
  const unit = useGame((s) => unitOf(s.save.currentDan));
  const plus = useGame((s) => monId ? s.save.plus[monId] ?? 0 : 0);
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
  const text = memberRoleShort(main, unit, monId, plus);
  return (
    <span className={`power-badge power-badge-${main.kind}${text.length >= 4 ? ' power-badge-long' : ''}${main.level === 5 ? ' power-badge-myth' : main.level === 4 ? ' power-badge-legend' : ''}`} aria-label={`${ROLE_NAME[main.kind]} ${text}${sub ? `、${ROLE_NAME[sub.kind]} ${memberRoleShort(sub, unit, monId, plus)}` : ''}`}>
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
export function RoleList({ roles, monId, size = 26 }: { roles: Role[]; monId: string; size?: number }) {
  const unit = useGame((s) => unitOf(s.save.currentDan));
  return (
    <ul className="skill-list">
      {roles.length > 0 && !roles.some((role) => role.kind === 'atk') && (
        <li><RoleIcon kind="atk" size={size} /><span>ついげき +{pursuitOf(monId, undefined, unit)}</span></li>
      )}
      {roles.map((r) => (
        <li key={r.kind}>
          <RoleIcon kind={r.kind} size={size} />
          <span>{roleText(r, unit, monsterPower(monId))}</span>
        </li>
      ))}
    </ul>
  );
}

/** なかまが もつ アクティブスキルの しょうかいボックス（パーティ・ずかん用）。 */
export function SkillBox({ monId, compact = false }: { monId: string; compact?: boolean }) {
  const unit = useGame((s) => unitOf(s.save.currentDan));
  const skill = skillOf(monId);
  if (!skill) return null;
  return (
    <div className={`active-skill-box skill-kind-${skill.kind}${compact ? ' is-compact' : ''}`}>
      <div className="active-skill-head">
        <RoleIcon kind={skill.kind === 'kuku' ? 'def' : skill.kind} size={compact ? 18 : 22} />
        <span className="active-skill-badge">とくぎ</span>
        <strong className="active-skill-name">{skill.name}</strong>
        <span className="active-skill-charge">{skillChargeText(skill)}</span>
      </div>
      <p className="active-skill-desc">{skillShortDesc(skill, unit)}</p>
      {skill.tier === 5 && <p className="myth-passive"><b>しんわの ちから</b> ほかの なかまの ついげき ×1.5</p>}
    </div>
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

/** よつば（4まいの はっぱ）。 */
function Yotsuba({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} className="bd-clover">
      <path d="M0 4 V24" fill="none" strokeWidth={4} strokeLinecap="round" />
      <circle cx={-9} cy={-9} r={9} />
      <circle cx={9} cy={-9} r={9} />
      <circle cx={-9} cy={7} r={9} />
      <circle cx={9} cy={7} r={9} />
    </g>
  );
}

/** ろっかく すいしょう（ろっかく どうくつ）。 */
function Crystal({ x, y, w = 26, h = 76 }: { x: number; y: number; w?: number; h?: number }) {
  const hw = w / 2;
  return (
    <g transform={`translate(${x} ${y})`}>
      <polygon points={`0,${-h} ${hw},${-h * 0.72} ${hw},${-h * 0.14} 0,0 ${-hw},${-h * 0.14} ${-hw},${-h * 0.72}`} className="bd-crystal" />
      <polygon points={`0,${-h} ${hw * 0.6},${-h * 0.68} 0,${-h * 0.16} ${-hw * 0.4},${-h * 0.68}`} className="bd-crystal-shine" />
    </g>
  );
}

/** しまごとの けしき（とおくの 山の うしろ）。 */
function SceneBack({ theme }: { theme: IslandTheme }) {
  if (theme === 'ryukazan') return (
    <g>
      <circle cx="520" cy="178" r="94" fill="#ffd18d" />
      <path d="M0 436L177 338 303 367 453 222 490 229 531 217 573 232 685 362 827 333 1024 423V535H0Z" fill="#572f53" />
      <path d="M449 224L477 247 492 235 514 265 532 231 554 244 575 231 549 281 567 321 542 352 565 385 533 433 482 442 520 390 505 353 532 313 511 288 485 280Z" fill="#ff9c56" />
      <path d="M0 433Q201 442 337 397Q421 368 508 424Q637 468 813 405Q899 380 1024 420" fill="none" stroke="#ff6c54" strokeWidth="12" />
      {[210, 326, 405, 466, 559, 625, 733, 857].map((x, i) => <circle key={x} cx={x} cy={103 + (i * 41) % 141} r={4 + i % 3} fill="#ffda8f" />)}
    </g>
  );
  if (theme === 'hyoga') return (
    <g>
      <path d="M0 341L131 169 225 309 381 92 548 341 713 161 832 305 946 140 1024 258V488H0Z" fill="#80a6ce" />
      <path d="M65 257L131 169 179 240 143 227 128 245 113 222ZM291 223L381 92 469 223 402 192 382 205 349 181ZM646 231L713 161 782 245 728 224 704 233 692 210ZM891 213L946 140 1007 228 958 208 946 219 930 193Z" fill="#f0fdff" />
      <path d="M0 365Q289 323 489 362T1024 351V475H0Z" fill="#9fe5ef" />
      <path d="M28 397L243 383 289 412 496 392 448 365M289 412L252 446M615 410L716 384 916 405 997 361" fill="none" stroke="#effdff" strokeWidth="5" />
    </g>
  );
  if (theme === 'yozora') return (
    <g>
      <circle cx="509" cy="148" r="70" fill="#ece4ff" opacity=".85" />
      <circle cx="539" cy="123" r="64" fill="#30265f" />
      {[79, 183, 294, 398, 628, 701, 808, 914, 978].map((x, i) => (
        <path key={x} transform={`translate(${x} ${73 + (i * 59) % 158})`} d="M0-9L2-2 9 0 2 2 0 9-2 2-9 0-2-2Z" fill="#ffe6ab" />
      ))}
      <path d="M790 115L952 65M239 153L354 113" stroke="#c9b9f6" strokeWidth="4" strokeLinecap="round" />
      <path d="M0 466L187 352 261 382 409 271 455 278 512 230 587 310 640 293 779 408 873 370 1024 444V530H0Z" fill="#352954" />
      <path d="M433 306L512 230 587 310 539 298 520 282 495 298 476 282Z" fill="#bbabd9" />
    </g>
  );
  if (theme === 'kaen') return (
    <g>
      <circle cx={541} cy={190} r={87} fill="#ffd496" opacity=".7" />
      <path d="M0 410 L135 292 L220 335 L383 218 L516 340 L664 262 L798 331 L942 237 L1024 320 V580 H0 Z" fill="#963751" />
      {[95, 249, 794, 933].map((x, i) => (
        <g key={x} transform={`translate(${x} ${i % 2 ? 414 : 382})`}>
          <path d="M-45 54 L-24 -44 H24 L47 54 Z" fill="#542944" />
          <path d="M-23 -45 C-52 -81 -1 -100 -10 -153 C28 -132 14 -105 27 -90 Q44 -68 23 -44 Z" fill="#ff8249" />
          <path d="M-12 -45 Q-26 -64 3 -100 Q1 -79 16 -67 Q28 -51 14 -45 Z" fill="#ffe385" />
        </g>
      ))}
    </g>
  );
  if (theme === 'tokei') return (
    <g>
      {[116, 213, 365, 651, 780, 920].map((x, i) => <circle key={x} cx={x} cy={85 + (i * 47) % 134} r={3 + i % 3} fill="#d6eeff" />)}
      <path d="M0 427 L130 339 L275 413 L424 354 H597 L745 395 L918 334 L1024 420 V550 H0 Z" fill="#382e68" />
      <path d="M419 427 V234 H445 V196 L512 113 L579 196 V234 H605 V427 Z" fill="#302344" stroke="#8268a4" strokeWidth={8} />
      <circle cx={512} cy={250} r={52} fill="#f7ddaa" stroke="#ad825b" strokeWidth={9} />
      <path d="M512 220 V250 L540 260 M512 288 V294 M471 250 H477 M547 250 H553" fill="none" stroke="#523b58" strokeWidth={6} strokeLinecap="round" />
      <path d="M487 426 V339 Q512 311 537 339 V426 Z" fill="#645283" />
    </g>
  );
  if (theme === 'tsukimi') return (
    <g>
      <circle cx={511} cy={163} r={94} fill="#fff5be" />
      <circle cx={482} cy={135} r={18} fill="#f1d797" opacity=".55" />
      <circle cx={550} cy={187} r={24} fill="#f1d797" opacity=".5" />
      <path d="M0 425 Q180 244 372 376 Q542 419 682 343 Q853 263 1024 407 V550 H0 Z" fill="#7370a7" />
      <path d="M319 446 L368 397 H655 L708 446 Z" fill="#e1ac77" stroke="#76506f" strokeWidth={6} />
      {[98, 151, 857, 924].map((x, i) => <path key={x} transform={`translate(${x} ${404 + i % 2 * 29})`} d="M0 34 Q12 -9 -9 -53 M3 21 Q-7 -9 -31 -24 M3 12 Q21 -12 31 -14" stroke="#f7d98e" strokeWidth={6} fill="none" strokeLinecap="round" />)}
    </g>
  );
  if (theme === 'take') return (
    <g>
      <circle cx={520} cy={162} r={88} fill="#fff5b5" opacity=".8" />
      {[31, 103, 178, 252, 383, 644, 768, 832, 916, 989].map((x, i) => (
        <g key={x} transform={`translate(${x} 455) rotate(${i % 2 ? 7 : -6})`}>
          <path d={`M0 0 V-${262 + (i * 61) % 182}`} fill="none" stroke={i % 2 ? '#659862' : '#317460'} strokeWidth={19} strokeLinecap="round" />
          <path d="M-12 -84H12 M-12 -175H12 M-12 -265H12" fill="none" stroke="#d7e6a1" strokeWidth={5} />
          <path d="M0 -252Q-24 -287 -62 -274Q-37 -252 0 -248Q22 -270 64 -263Q37 -237 0 -244Z" fill="#538d53" />
          <path d="M0 -157Q20 -185 55 -183Q41 -159 0 -150Z" fill="#548b58" />
        </g>
      ))}
    </g>
  );
  if (theme === 'shinju') return (
    <g>
      <circle cx={523} cy={142} r={65} fill="#fff1cf" />
      <path d="M0 328Q160 229 296 340Q393 388 539 355Q637 304 764 333Q897 266 1024 324V490H0Z" fill="#78b9b4" />
      <path d="M0 397Q224 359 401 405T777 400Q918 368 1024 396V490H0Z" fill="#8dddd2" />
      <path d="M10 408Q170 386 296 409M544 421Q657 400 750 411M829 396Q906 382 1011 397" stroke="#eafff4" strokeWidth={6} fill="none" />
      {[{ x: 133, y: 352 }, { x: 844, y: 363 }].map(({ x, y }) => (
        <g key={x} transform={`translate(${x} ${y})`} stroke="#af7eae" strokeWidth={5}>
          <path d="M-58 10Q-77 -16 -55 -26Q-67 -56 -37 -61Q-22 -89 0 -72Q22 -89 37 -61Q67 -56 55 -26Q77 -16 58 10Z" fill="#f6d9e8" />
          <path d="M-42 -40 0 9 41 -40M0 -63V9" fill="none" />
          <circle cy={-12} r={21} fill="#fffff0" />
          <path d="M-64 11Q0 -1 64 11Q28 43 0 43T-64 11Z" fill="#dbb7dc" />
        </g>
      ))}
    </g>
  );
  if (theme === 'kinoko') return (
    <g>
      <path d="M0 324Q201 197 361 322Q509 398 666 305Q825 214 1024 302V508H0Z" fill="#737d82" />
      {[60, 179, 277, 752, 849, 965].map((x, i) => (
        <g key={x} transform={`translate(${x} 431) scale(${0.72 + (i % 3) * 0.22})`}>
          <path d="M-14 -106H14L24 2H-23Z" fill="#e8cba8" />
          <path d="M-82 -98Q-68 -183 0 -183T82 -98Q0 -65 -82 -98Z" fill={i % 2 ? '#bd72a2' : '#d88d62'} />
          <ellipse cx={-32} cy={-137} rx={17} ry={12} fill="#ffe4c1" />
          <ellipse cx={25} cy={-158} rx={12} ry={9} fill="#ffe4c1" />
          <ellipse cx={47} cy={-114} rx={14} ry={8} fill="#ffe4c1" />
        </g>
      ))}
      {[93, 204, 337, 409, 624, 706, 860, 965].map((x, i) => <circle key={x} cx={x} cy={151 + (i * 73) % 173} r={3 + i % 3} fill="#fff3c3" opacity=".8" />)}
    </g>
  );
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
  if (theme === 'mizuumi') return <circle cx={200} cy={144} r={46} className="bd-sun" />;
  if (theme === 'doukutsu') {
    const crystals: [number, number, number, number][] = [
      [150, 496, 30, 92],
      [304, 488, 24, 72],
      [432, 476, 32, 102],
      [592, 472, 34, 110],
      [726, 490, 24, 74],
      [874, 494, 30, 88],
    ];
    return (
      <g className="bd-scene">
        {/* どうくつの アーチ（左右の 岩かべ と 上の つらら） */}
        <path className="bd-cave-arch" d="M0 0 H1024 V112 Q840 58 680 96 Q512 48 344 96 Q180 58 0 118 Z" />
        <path className="bd-cave-arch" d="M0 90 Q110 210 72 520 H0 Z" />
        <path className="bd-cave-arch" d="M1024 90 Q914 210 952 520 H1024 Z" />
        {/* 6つの ろっかく すいしょう */}
        {crystals.map(([x, y, w, h], i) => (
          <Crystal key={i} x={x} y={y} w={w} h={h} />
        ))}
      </g>
    );
  }
  if (theme === 'hanazono') {
    // 7しょくの なないろ にじ
    const bands = ['#ff7a9e', '#ffa95c', '#ffe066', '#7bd86a', '#5ed0f5', '#6f8bff', '#b97aff'];
    return (
      <g className="bd-scene">
        <circle cx={176} cy={142} r={46} className="bd-sun" />
        <g className="bd-rainbow" fill="none" strokeLinecap="round">
          {bands.map((col, i) => {
            const rx = 440 - i * 16;
            const ry = 320 - i * 14;
            return <path key={col} d={`M${512 - rx} 500 A${rx} ${ry} 0 0 1 ${512 + rx} 500`} stroke={col} strokeWidth={15} />;
          })}
        </g>
      </g>
    );
  }
  if (theme === 'umi') {
    const bubbles: [number, number, number][] = [
      [350, 392, 11],
      [386, 344, 8],
      [440, 370, 13],
      [496, 326, 9],
      [554, 360, 12],
      [602, 336, 7],
      [642, 386, 10],
      [684, 352, 8],
    ];
    return (
      <g className="bd-scene">
        <circle cx={190} cy={142} r={48} className="bd-sun" />
        <path className="bd-sea" d="M0 452 H1024 V768 H0 Z" />
        <path className="bd-sea-light" d="M0 452 H1024 V480 H0 Z" />
        {/* うみの いわ と さんご */}
        <path className="bd-rock" d="M320 524 Q334 404 378 394 Q422 390 434 524 Z" />
        <path className="bd-rock-light" d="M348 476 Q356 420 378 408 Q382 436 372 476 Z" />
        <path className="bd-rock" d="M590 524 Q602 414 646 404 Q688 402 702 524 Z" />
        <path className="bd-rock-light" d="M618 478 Q624 426 646 416 Q650 442 640 478 Z" />
        {/* 8つの あわ */}
        <g className="bd-bubble">
          {bubbles.map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} />
          ))}
        </g>
        <g className="bd-foam">
          <path d="M90 504 q22 -12 44 0 q22 12 44 0" />
          <path d="M472 524 q20 -10 40 0 q20 10 40 0" />
          <path d="M780 512 q22 -12 44 0 q22 12 44 0" />
          <path d="M230 554 q22 -12 44 0 q22 12 44 0" />
        </g>
      </g>
    );
  }
  if (theme === 'touge') {
    // きゅうびの とうげ: 大きな ゆうひ ＋ 9つの おにび（きつねび）
    const wisps: [number, number][] = [
      [256, 376],
      [338, 304],
      [394, 240],
      [452, 182],
      [512, 146],
      [572, 182],
      [630, 240],
      [686, 304],
      [768, 376],
    ];
    return (
      <g className="bd-scene">
        <circle cx={512} cy={272} r={76} className="bd-sun" />
        <g className="bd-ember">
          {wisps.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i === 4 ? 7.5 : 5.5} />
          ))}
        </g>
      </g>
    );
  }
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
  if (theme === 'mizuumi') {
    // しずかな みずうみ ＋ 4まいの はすの は
    return (
      <g className="bd-scene">
        <path className="bd-lake" d="M0 494 Q256 482 512 496 Q768 510 1024 494 V620 H0 Z" />
        <path className="bd-lake-shine" d="M120 518 H340 M430 510 H620 M700 524 H910 M240 544 H410 M580 546 H770" />
        {[350, 448, 578, 676].map((x, i) => (
          <path key={x} className="bd-lily" d={`M${x} ${522 + (i % 2) * 14} m-18,0 a18,8 0 1,0 36,0 a18,8 0 1,0 -12,-6 l-6,6 z`} />
        ))}
      </g>
    );
  }
  if (theme === 'touge') {
    // とうげの てっぺんの とりい
    return (
      <g className="bd-scene" transform="translate(512 440)">
        <rect x={-38} y={-88} width={11} height={92} rx={3} className="bd-torii" />
        <rect x={27} y={-88} width={11} height={92} rx={3} className="bd-torii" />
        <rect x={-48} y={-68} width={96} height={10} rx={4} className="bd-torii" />
        <path className="bd-torii-top" d="M-64 -98 Q0 -88 64 -98 L58 -84 Q0 -76 -58 -84 Z" />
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
  if (theme === 'mizuumi') {
    return (
      <g className="bd-scene">
        <Yotsuba x={110} y={638} s={1.1} />
        <Yotsuba x={372} y={628} s={0.95} />
        <Yotsuba x={658} y={632} s={1} />
        <Yotsuba x={912} y={636} s={1.15} />
      </g>
    );
  }
  if (theme === 'doukutsu') {
    return (
      <g className="bd-scene">
        <Crystal x={108} y={654} w={16} h={34} />
        <Crystal x={368} y={644} w={14} h={28} />
        <Crystal x={662} y={646} w={14} h={30} />
        <Crystal x={916} y={652} w={16} h={34} />
      </g>
    );
  }
  if (theme === 'hanazono') {
    // 7しょくの 7つの はな
    const cols = ['#ff7a9e', '#ffa95c', '#ffe066', '#7bd86a', '#5ed0f5', '#7b96ff', '#c98aff'];
    const xs = [92, 232, 366, 512, 654, 796, 932];
    return (
      <g className="bd-scene">
        {xs.map((x, i) => {
          const y = 630 + (i % 2) * 12;
          return (
            <g key={x} transform={`translate(${x} ${y})`}>
              {Array.from({ length: 5 }, (_, p) => {
                const a = (p * 2 * Math.PI) / 5 - Math.PI / 2;
                return <circle key={p} cx={Math.cos(a) * 8} cy={Math.sin(a) * 8} r={5.5} fill={cols[i]} stroke="#2f5236" strokeWidth={2} />;
              })}
              <circle cx={0} cy={0} r={4.5} fill="#fff7ae" stroke="#2f5236" strokeWidth={2} />
            </g>
          );
        })}
      </g>
    );
  }
  if (theme === 'umi') {
    return (
      <g className="bd-scene bd-coral">
        {[120, 390, 640, 895].map((x, i) => (
          <path key={x} d={`M${x} 650 V622 M${x} 636 L${x - 10} 624 M${x} 634 L${x + 10} 622`} stroke={i % 2 === 0 ? '#ff8a7a' : '#ffba52'} strokeWidth={6} strokeLinecap="round" fill="none" />
        ))}
      </g>
    );
  }
  if (theme === 'touge') {
    return (
      <g className="bd-scene bd-susuki">
        {[130, 355, 675, 890].map((x, i) => (
          <path key={x} d={`M${x} 650 Q${x - 10} 622 ${x - 20} 612 M${x} 650 Q${x + 4} 618 ${x + 14} 610`} strokeWidth={4.5} strokeLinecap="round" fill="none" opacity={0.85} data-idx={i} />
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
