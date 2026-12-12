/**
 * ホームの ボタンに のせる 絵（SVG）。字が 読めなくても 絵で えらべる ように、大きく・ふとい線で かく。
 * どれも 48×48 の わくに かいて、size で 大きさを かえる。音は つかわない。
 */
import type { ReactNode } from 'react';
import type { DungeonTheme } from '../engine/dungeon';

const INK = '#241445';
const line = { stroke: INK, strokeWidth: 2.6, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

interface IconProps {
  size?: number;
  className?: string;
}

function Svg({ size = 48, className, children }: IconProps & { children: ReactNode }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" className={`menu-icon${className ? ` ${className}` : ''}`}>
      {children}
    </svg>
  );
}

/** ぼうけん: くねくね道の 先に はたが 立つ（すごろくの マップ）。 */
export function AdventureIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M3 37 C3 29 12 27 24 27 C36 27 45 29 45 37 C45 43 36 45 24 45 C12 45 3 43 3 37 Z" fill="#8fe07f" {...line} />
      <path d="M9 40 C14 35 19 41 24 37 C28 34 30 33 33 31" fill="none" stroke="#fff7ae" strokeWidth={4.6} strokeLinecap="round" />
      <path d="M9 40 C14 35 19 41 24 37 C28 34 30 33 33 31" fill="none" stroke={INK} strokeWidth={1.6} strokeLinecap="round" strokeDasharray="0.1 5" />
      <path d="M33 31 V6" fill="none" {...line} strokeWidth={3} />
      <path d="M33 6 L45 11 L33 17 Z" fill="#ff5d8f" {...line} />
      <circle cx={12} cy={21} r={6.5} fill="#ffd23f" {...line} />
      <path d="M12 17.5 L13.2 20 L16 20.3 L13.9 22.2 L14.5 25 L12 23.6 L9.5 25 L10.1 22.2 L8 20.3 L10.8 20 Z" fill="#fff" stroke="none" />
    </Svg>
  );
}

/** しまえらび: うみに うかぶ しまと やしの木。 */
export function IslandIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M2 36 C8 32 14 40 22 36 C30 32 38 40 46 36 V44 C46 45.5 45 46 44 46 H4 C3 46 2 45.5 2 44 Z" fill="#6ac6ff" {...line} />
      <path d="M8 35 C10 26 18 22 25 22 C33 22 39 27 41 35 C36 38 30 33 24 36 C18 39 13 33 8 35 Z" fill="#ffe08a" {...line} />
      <path d="M26 24 C25 18 26 13 28 9" fill="none" stroke={INK} strokeWidth={5.4} strokeLinecap="round" />
      <path d="M26 24 C25 18 26 13 28 9" fill="none" stroke="#c98a4b" strokeWidth={2.6} strokeLinecap="round" />
      <path d="M28 9 C22 3 14 5 12 10 C18 8 23 9 28 9 Z" fill="#58c66a" {...line} />
      <path d="M28 9 C33 2 42 4 44 9 C38 8 33 9 28 9 Z" fill="#58c66a" {...line} />
      <path d="M28 9 C34 10 39 15 38 20 C35 15 32 12 28 9 Z" fill="#3fae55" {...line} />
      <path d="M28 9 C22 11 18 16 20 21 C22 16 25 12 28 9 Z" fill="#3fae55" {...line} />
    </Svg>
  );
}

/** ガチャ: カプセルの 入った ガチャマシン。 */
export function GachaIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M9 22 C9 9 16 3 24 3 C32 3 39 9 39 22 Z" fill="#e8f7ff" {...line} />
      <circle cx={17.5} cy={16} r={4.6} fill="#ff8fb4" {...line} strokeWidth={2} />
      <circle cx={28} cy={11.5} r={4.2} fill="#ffd23f" {...line} strokeWidth={2} />
      <circle cx={30.5} cy={18} r={3.8} fill="#6ac6ff" {...line} strokeWidth={2} />
      <path d="M7 22 H41 V41 C41 43.5 39.5 45 37 45 H11 C8.5 45 7 43.5 7 41 Z" fill="#ff5d8f" {...line} />
      <circle cx={17} cy={32} r={5.2} fill="#fff" {...line} />
      <path d="M13.8 32 H20.2" fill="none" {...line} strokeWidth={2.4} />
      <rect x={26.5} y={28.5} width={10} height={8} rx={2.5} fill={INK} />
      <path d="M12 40.5 H36" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" opacity={0.7} />
    </Svg>
  );
}

/** なかま: かけモンが 2ひき なかよく ならぶ。 */
export function FriendsIcon(p: IconProps) {
  return (
    <Svg {...p}>
      {/* うしろの子（みずいろ） */}
      <path d="M26 15 L28.5 8 L33 13 Z" fill="#6ac6ff" {...line} />
      <circle cx={33} cy={24} r={11.5} fill="#6ac6ff" {...line} />
      <circle cx={30} cy={22.5} r={1.9} fill={INK} />
      <circle cx={37.5} cy={22.5} r={1.9} fill={INK} />
      <path d="M31.5 27.5 Q33.8 30 36 27.5" fill="none" {...line} strokeWidth={2} />
      {/* まえの子（オレンジ・ねこみみ） */}
      <path d="M5 21 L5.5 11 L13 15 Z" fill="#ff8a3c" {...line} />
      <path d="M27 21 L26.5 11 L19 15 Z" fill="#ff8a3c" {...line} />
      <circle cx={16} cy={28} r={13} fill="#ff8a3c" {...line} />
      <ellipse cx={16} cy={32.5} rx={6.5} ry={4.8} fill="#ffe9bf" />
      <circle cx={11.3} cy={26} r={2.3} fill={INK} />
      <circle cx={20.7} cy={26} r={2.3} fill={INK} />
      <circle cx={10.6} cy={25.3} r={0.8} fill="#fff" />
      <circle cx={20} cy={25.3} r={0.8} fill="#fff" />
      <path d="M13.5 31.5 Q14.8 33.5 16 31.5 Q17.2 33.5 18.5 31.5" fill="none" {...line} strokeWidth={2} />
      {/* なかよしの ハート */}
      <path d="M38 37 C34.5 34.5 34 32.5 34 31.2 A2.3 2.3 0 0 1 38 30.3 A2.3 2.3 0 0 1 42 31.2 C42 32.5 41.5 34.5 38 37 Z" transform="translate(1 6)" fill="#ff5d8f" {...line} strokeWidth={2} />
    </Svg>
  );
}

/** がったい: 2つの たまが くっついて キラッと 光る。 */
export function FusionIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx={13} cy={31} r={9.5} fill="#ff8fb4" {...line} />
      <circle cx={35} cy={31} r={9.5} fill="#6ac6ff" {...line} />
      <circle cx={10} cy={28} r={2.4} fill="#fff" opacity={0.8} />
      <circle cx={32} cy={28} r={2.4} fill="#fff" opacity={0.8} />
      <path d="M15 14 C17 9 21 8 22.5 12.5" fill="none" {...line} strokeWidth={2.8} />
      <path d="M33 14 C31 9 27 8 25.5 12.5" fill="none" {...line} strokeWidth={2.8} />
      <path d="M24 16 L27 24.5 L35.5 27.5 L27 30.5 L24 39 L21 30.5 L12.5 27.5 L21 24.5 Z" fill="#ffd23f" {...line} />
      <path d="M24 22 L25.3 26.2 L29.5 27.5 L25.3 28.8 L24 33 L22.7 28.8 L18.5 27.5 L22.7 26.2 Z" fill="#fff7ae" stroke="none" />
    </Svg>
  );
}

/** ずかん: ひらいた 本と ほし。 */
export function BookIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M3 12 C9 8.5 17 8.5 24 13 C31 8.5 39 8.5 45 12 V40 C39 36.5 31 36.5 24 41 C17 36.5 9 36.5 3 40 Z" fill="#2f7fd6" {...line} />
      <path d="M6 10 C11 7 18 7.5 24 11.5 V37.5 C18 33.5 11 33 6 36 Z" fill="#fff" {...line} />
      <path d="M42 10 C37 7 30 7.5 24 11.5 V37.5 C30 33.5 37 33 42 36 Z" fill="#fff" {...line} />
      <path d="M10 15.5 C13 14.5 16.5 15 19.5 16.5 M10 21 C13 20 16.5 20.5 19.5 22 M10 26.5 C13 25.5 16.5 26 19.5 27.5" fill="none" stroke="#9db7e8" strokeWidth={2.2} strokeLinecap="round" />
      <path d="M33 14 L35.1 18.5 L40 19.1 L36.3 22.4 L37.4 27.2 L33 24.7 L28.6 27.2 L29.7 22.4 L26 19.1 L30.9 18.5 Z" fill="#ffd23f" {...line} strokeWidth={2} />
    </Svg>
  );
}

/** とびいし: 水の 上の 石を ぴょんと とぶ。 */
export function StonesIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M2 30 C2 23 12 20 24 20 C36 20 46 23 46 30 V38 C46 43 36 46 24 46 C12 46 2 43 2 38 Z" fill="#6ac6ff" {...line} />
      <ellipse cx={11} cy={37} rx={7} ry={4} fill="#d9d2c4" {...line} />
      <ellipse cx={25} cy={31} rx={7} ry={4} fill="#efe9dc" {...line} />
      <ellipse cx={38} cy={36} rx={6} ry={3.5} fill="#d9d2c4" {...line} />
      <path d="M11 30 C13 14 22 12 25 25" fill="none" stroke={INK} strokeWidth={2.6} strokeLinecap="round" strokeDasharray="0.1 5.5" />
      <path d="M21.5 22 L25 26 L28 21.5" fill="none" {...line} />
      <path d="M36 4 L37.6 8.4 L42 10 L37.6 11.6 L36 16 L34.4 11.6 L30 10 L34.4 8.4 Z" fill="#ffd23f" {...line} strokeWidth={2} />
    </Svg>
  );
}

/** ホームへ: おうち。 */
export function HomeIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M8 23 V41 C8 42.5 9 43.5 10.5 43.5 H37.5 C39 43.5 40 42.5 40 41 V23" fill="#fff7ae" {...line} strokeWidth={3} />
      <path d="M3.5 25 L24 6 L44.5 25" fill="none" stroke={INK} strokeWidth={8.5} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M3.5 25 L24 6 L44.5 25" fill="none" stroke="#ff8a3c" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M19.5 43 V32 C19.5 30.5 20.5 29.5 22 29.5 H26 C27.5 29.5 28.5 30.5 28.5 32 V43" fill="#ff8fb4" {...line} strokeWidth={3} />
    </Svg>
  );
}

/** きょうの ダンジョン: いしの もんと、下へ おりる かいだん。おくで ほうせきが ひかる。 */
export function DungeonIcon(p: IconProps) {
  return (
    <Svg {...p}>
      {/* いしの もん */}
      <path d="M5 45 V20 C5 9 13 3 24 3 C35 3 43 9 43 20 V45 Z" fill="#b9b0d6" {...line} />
      <path d="M12 45 V22 C12 14 17 10 24 10 C31 10 36 14 36 22 V45 Z" fill="#2f1f63" {...line} />
      {/* いしの つぎめ */}
      <path d="M5 21 H12 M5 32 H12 M36 21 H43 M36 32 H43 M17 5.5 L19.5 10.8 M31 5.5 L28.5 10.8" fill="none" stroke={INK} strokeWidth={2} strokeLinecap="round" />
      {/* 下へ おりる かいだん */}
      <path d="M14.5 45 V39 H19.5 V34.5 H28.5 V39 H33.5 V45 Z" fill="#6f5fb8" stroke={INK} strokeWidth={2} strokeLinejoin="round" />
      <path d="M19.5 39 H28.5" fill="none" stroke={INK} strokeWidth={1.8} strokeLinecap="round" />
      {/* おくで ひかる ほうせき */}
      <path d="M24 15 L28.5 21 L24 27 L19.5 21 Z" fill="#ffd23f" stroke={INK} strokeWidth={2} strokeLinejoin="round" />
      <path d="M22.3 20 L24 17.6" fill="none" stroke="#fff" strokeWidth={1.6} strokeLinecap="round" />
      {/* たいまつ */}
      <path d="M8.5 13.5 C6.5 11 7.5 8.5 9 6.5 C9.8 8.8 12 9.8 11 12.5 C10.5 13.8 9.3 14.2 8.5 13.5 Z" fill="#ff8a3c" stroke={INK} strokeWidth={1.6} strokeLinejoin="round" />
      <path d="M39.5 13.5 C37.5 11 38.5 8.5 40 6.5 C40.8 8.8 43 9.8 42 12.5 C41.5 13.8 40.3 14.2 39.5 13.5 Z" fill="#ff8a3c" stroke={INK} strokeWidth={1.6} strokeLinejoin="round" />
    </Svg>
  );
}

/** たからばこ（おたからデー・クリアの ごほうび）。 */
export function ChestIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M6 22 C6 12 13 7 24 7 C35 7 42 12 42 22 Z" fill="#c9773a" {...line} />
      <path d="M5 22 H43 V39 C43 41.5 41.5 43 39 43 H9 C6.5 43 5 41.5 5 39 Z" fill="#e89a4a" {...line} />
      <path d="M14 8.5 V43 M34 8.5 V43" fill="none" stroke={INK} strokeWidth={2.2} />
      <path d="M5 22 H43" fill="none" {...line} strokeWidth={3} />
      <rect x={19.5} y={18} width={9} height={10} rx={2.5} fill="#ffd23f" {...line} strokeWidth={2.2} />
      <circle cx={24} cy={22.5} r={1.7} fill={INK} />
      <path d="M24 0.5 L25.3 3.7 L28.5 5 L25.3 6.3 L24 9.5 L22.7 6.3 L19.5 5 L22.7 3.7 Z" fill="#fff7ae" stroke={INK} strokeWidth={1.4} strokeLinejoin="round" />
    </Svg>
  );
}

/** おさらい: かけざんの カードが 3まい かさなる。 */
function ReviewIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <rect x={5} y={13} width={22} height={28} rx={4} fill="#8fd8ff" transform="rotate(-14 16 27)" {...line} />
      <rect x={21} y={13} width={22} height={28} rx={4} fill="#ffb7d5" transform="rotate(14 32 27)" {...line} />
      <rect x={13} y={8} width={22} height={30} rx={4} fill="#fff" {...line} />
      <path d="M19 18 L29 28 M29 18 L19 28" fill="none" stroke="#ff5d8f" strokeWidth={4} strokeLinecap="round" />
    </Svg>
  );
}

/** ひっさつ: 大きな きらめき。 */
export function SpecialIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M22 3 L27 17 L41 22 L27 27 L22 41 L17 27 L3 22 L17 17 Z" fill="#ffd23f" {...line} />
      <path d="M22 12 L24.5 19.5 L32 22 L24.5 24.5 L22 32 L19.5 24.5 L12 22 L19.5 19.5 Z" fill="#fff7ae" stroke="none" />
      <path d="M38 30 L40 35 L45 37 L40 39 L38 44 L36 39 L31 37 L36 35 Z" fill="#ff8fb4" {...line} strokeWidth={2} />
      <path d="M39 4 L40.3 7.7 L44 9 L40.3 10.3 L39 14 L37.7 10.3 L34 9 L37.7 7.7 Z" fill="#8fd8ff" {...line} strokeWidth={1.8} />
    </Svg>
  );
}

/** サイコロ: ころがる りったいサイコロ。 */
export function DiceIcon(p: IconProps) {
  return (
    <Svg {...p}>
      {/* 上のめん */}
      <path d="M24 4 L42 13 L24 22 L6 13 Z" fill="#fffaf0" {...line} />
      {/* ひだりのめん */}
      <path d="M6 13 L24 22 V43 L6 34 Z" fill="#ffe799" {...line} />
      {/* みぎのめん */}
      <path d="M42 13 L24 22 V43 L42 34 Z" fill="#ffcf56" {...line} />
      {/* 上のめ（1: ピンクのおおきなまる） */}
      <ellipse cx={24} cy={13} rx={4.2} ry={2.7} fill="#ff5d8f" stroke={INK} strokeWidth={1.8} />
      {/* ひだりのめ（2） */}
      <circle cx={11.5} cy={23.5} r={2.4} fill={INK} />
      <circle cx={18.5} cy={32.5} r={2.4} fill={INK} />
      {/* みぎのめ（3） */}
      <circle cx={37} cy={21.5} r={2.2} fill={INK} />
      <circle cx={33} cy={28} r={2.2} fill={INK} />
      <circle cx={29} cy={34.5} r={2.2} fill={INK} />
    </Svg>
  );
}

/** なかまマス: かけモンの たまご。 */
export function EggIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M24 5 C15 5 9 19 9 30 C9 39 15 44 24 44 C33 44 39 39 39 30 C39 19 33 5 24 5 Z" fill="#fffaf0" {...line} />
      <circle cx={18} cy={20} r={4.2} fill="#6ac6ff" stroke={INK} strokeWidth={2} />
      <circle cx={30} cy={28} r={4.8} fill="#ff8fb4" stroke={INK} strokeWidth={2} />
      <circle cx={17} cy={35} r={3.4} fill="#ffd23f" stroke={INK} strokeWidth={2} />
      <path d="M18 11 C20 8.5 23 8 25 8.5" fill="none" stroke="#fff" strokeWidth={2.5} strokeLinecap="round" />
      <path d="M39 6 L40.3 9.7 L44 11 L40.3 12.3 L39 16 L37.7 12.3 L34 11 L37.7 9.7 Z" fill="#ffd23f" stroke={INK} strokeWidth={1.8} strokeLinejoin="round" />
    </Svg>
  );
}

/** もう1かいマス: ぴゅーんと とぶ ロケット。 */
export function RocketIcon(p: IconProps) {
  return (
    <Svg {...p}>
      {/* ほのお */}
      <path d="M19 35 L24 46 L29 35 Z" fill="#ffd23f" {...line} strokeWidth={2.2} />
      {/* はね */}
      <path d="M15 26 L7 34 L16 35 Z" fill="#ff5d8f" {...line} />
      <path d="M33 26 L41 34 L32 35 Z" fill="#ff5d8f" {...line} />
      {/* ほんたい */}
      <path d="M24 4 C16 12 14 22 15 35 H33 C34 22 32 12 24 4 Z" fill="#fff" {...line} />
      <path d="M24 4 C19.5 8.5 17 13.5 16 18 H32 C31 13.5 28.5 8.5 24 4 Z" fill="#ff5d8f" {...line} />
      {/* まど */}
      <circle cx={24} cy={24.5} r={4.8} fill="#6ac6ff" {...line} strokeWidth={2.4} />
      <circle cx={22.5} cy={23} r={1.4} fill="#fff" />
    </Svg>
  );
}

/** つよいモヤマス: カミナリを まとう モヤ。 */
export function StormMoyaIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path
        d="M11 33 C5 33 4 24 9.5 22 C6 15 13 9 20 12 C22 5 33 5 35 12 C41 9 46 15 43 22 C47 24 46 33 39 33 Z"
        fill="#7a5cd6"
        {...line}
      />
      <path d="M16 19 L22 21.5 M32 19 L26 21.5" fill="none" stroke={INK} strokeWidth={2.6} strokeLinecap="round" />
      <circle cx={19} cy={24.5} r={2} fill="#ffe066" stroke={INK} strokeWidth={1.4} />
      <circle cx={29} cy={24.5} r={2} fill="#ffe066" stroke={INK} strokeWidth={1.4} />
      <path d="M26 28 L19.5 36.5 H25 L22.5 45.5 L31 35 H25.5 Z" fill="#ffd23f" {...line} strokeWidth={2.2} />
    </Svg>
  );
}

/** 1マスもどるマス: ぐるぐる うずまき。 */
export function SwirlIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx={24} cy={24} r={19} fill="#dff6ff" {...line} />
      <path
        d="M24 24 C24 21.5 26.5 20.5 28 22.5 C30 25 27.5 29.5 23.5 29.5 C18 29.5 15.5 24 17 19 C19 13 26.5 11.5 32 15 C38 19 38.5 29 33 35 C28 40 19 40.5 13.5 36"
        fill="none"
        stroke="#5c7cfa"
        strokeWidth={4.2}
        strokeLinecap="round"
      />
      <path d="M12 31 L12.5 37.5 L19 36.5" fill="none" stroke={INK} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** ダンジョンの テーマの しるし（おたから・なかま・おさらい・ひっさつ）。 */
export function ThemeIcon({ theme, ...p }: IconProps & { theme: DungeonTheme }) {
  if (theme === 'treasure') return <ChestIcon {...p} />;
  if (theme === 'friends') return <FriendsIcon {...p} />;
  if (theme === 'review') return <ReviewIcon {...p} />;
  return <SpecialIcon {...p} />;
}
