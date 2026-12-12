/**
 * ホームの ボタンに のせる 絵（SVG）。字が 読めなくても 絵で えらべる ように、大きく・ふとい線で かく。
 * どれも 48×48 の わくに かいて、size で 大きさを かえる。音は つかわない。
 */
import type { ReactNode } from 'react';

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
      <path d="M12 17.500 L13.200 20 L16 20.300 L13.900 22.200 L14.500 25 L12 23.600 L9.500 25 L10.100 22.200 L8 20.300 L10.800 20 Z" fill="#fff" stroke="none" />
    </Svg>
  );
}

/** しまえらび: うみに うかぶ しまと やしの木。 */
export function IslandIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M2 36 C8 32 14 40 22 36 C30 32 38 40 46 36 V44 C46 45.500 45 46 44 46 H4 C3 46 2 45.500 2 44 Z" fill="#6ac6ff" {...line} />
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
      <circle cx={17.500} cy={16} r={4.6} fill="#ff8fb4" {...line} strokeWidth={2} />
      <circle cx={28} cy={11.500} r={4.200} fill="#ffd23f" {...line} strokeWidth={2} />
      <circle cx={30.500} cy={18} r={3.800} fill="#6ac6ff" {...line} strokeWidth={2} />
      <path d="M7 22 H41 V41 C41 43.500 39.500 45 37 45 H11 C8.500 45 7 43.500 7 41 Z" fill="#ff5d8f" {...line} />
      <circle cx={17} cy={32} r={5.200} fill="#fff" {...line} />
      <path d="M13.800 32 H20.200" fill="none" {...line} strokeWidth={2.4} />
      <rect x={26.500} y={28.500} width={10} height={8} rx={2.500} fill={INK} />
      <path d="M12 40.500 H36" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" opacity={0.7} />
    </Svg>
  );
}

/** なかま: かけモンが 2ひき なかよく ならぶ。 */
export function FriendsIcon(p: IconProps) {
  return (
    <Svg {...p}>
      {/* うしろの子（みずいろ） */}
      <path d="M26 15 L28.500 8 L33 13 Z" fill="#6ac6ff" {...line} />
      <circle cx={33} cy={24} r={11.500} fill="#6ac6ff" {...line} />
      <circle cx={30} cy={22.500} r={1.900} fill={INK} />
      <circle cx={37.500} cy={22.500} r={1.900} fill={INK} />
      <path d="M31.500 27.500 Q33.800 30 36 27.500" fill="none" {...line} strokeWidth={2} />
      {/* まえの子（オレンジ・ねこみみ） */}
      <path d="M5 21 L5.500 11 L13 15 Z" fill="#ff8a3c" {...line} />
      <path d="M27 21 L26.500 11 L19 15 Z" fill="#ff8a3c" {...line} />
      <circle cx={16} cy={28} r={13} fill="#ff8a3c" {...line} />
      <ellipse cx={16} cy={32.500} rx={6.500} ry={4.800} fill="#ffe9bf" />
      <circle cx={11.300} cy={26} r={2.300} fill={INK} />
      <circle cx={20.700} cy={26} r={2.300} fill={INK} />
      <circle cx={10.600} cy={25.300} r={0.800} fill="#fff" />
      <circle cx={20} cy={25.300} r={0.800} fill="#fff" />
      <path d="M13.500 31.500 Q14.800 33.500 16 31.500 Q17.200 33.500 18.500 31.500" fill="none" {...line} strokeWidth={2} />
      {/* なかよしの ハート */}
      <path d="M38 37 C34.500 34.500 34 32.500 34 31.200 A2.300 2.300 0 0 1 38 30.300 A2.300 2.300 0 0 1 42 31.200 C42 32.500 41.500 34.500 38 37 Z" transform="translate(1 6)" fill="#ff5d8f" {...line} strokeWidth={2} />
    </Svg>
  );
}

/** がったい: 2つの たまが くっついて キラッと 光る。 */
export function FusionIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <circle cx={13} cy={31} r={9.500} fill="#ff8fb4" {...line} />
      <circle cx={35} cy={31} r={9.500} fill="#6ac6ff" {...line} />
      <circle cx={10} cy={28} r={2.400} fill="#fff" opacity={0.8} />
      <circle cx={32} cy={28} r={2.400} fill="#fff" opacity={0.8} />
      <path d="M15 14 C17 9 21 8 22.500 12.500" fill="none" {...line} strokeWidth={2.800} />
      <path d="M33 14 C31 9 27 8 25.500 12.500" fill="none" {...line} strokeWidth={2.800} />
      <path d="M24 16 L27 24.500 L35.500 27.500 L27 30.500 L24 39 L21 30.500 L12.500 27.500 L21 24.500 Z" fill="#ffd23f" {...line} />
      <path d="M24 22 L25.300 26.200 L29.500 27.500 L25.300 28.800 L24 33 L22.700 28.800 L18.500 27.500 L22.700 26.200 Z" fill="#fff7ae" stroke="none" />
    </Svg>
  );
}

/** ずかん: ひらいた 本と ほし。 */
export function BookIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M3 12 C9 8.500 17 8.500 24 13 C31 8.500 39 8.500 45 12 V40 C39 36.500 31 36.500 24 41 C17 36.500 9 36.500 3 40 Z" fill="#2f7fd6" {...line} />
      <path d="M6 10 C11 7 18 7.500 24 11.500 V37.500 C18 33.500 11 33 6 36 Z" fill="#fff" {...line} />
      <path d="M42 10 C37 7 30 7.500 24 11.500 V37.500 C30 33.500 37 33 42 36 Z" fill="#fff" {...line} />
      <path d="M10 15.500 C13 14.500 16.500 15 19.500 16.500 M10 21 C13 20 16.500 20.500 19.500 22 M10 26.500 C13 25.500 16.500 26 19.500 27.500" fill="none" stroke="#9db7e8" strokeWidth={2.200} strokeLinecap="round" />
      <path d="M33 14 L35.100 18.500 L40 19.100 L36.300 22.400 L37.400 27.200 L33 24.700 L28.600 27.200 L29.700 22.400 L26 19.100 L30.900 18.500 Z" fill="#ffd23f" {...line} strokeWidth={2} />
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
      <ellipse cx={38} cy={36} rx={6} ry={3.500} fill="#d9d2c4" {...line} />
      <path d="M11 30 C13 14 22 12 25 25" fill="none" stroke={INK} strokeWidth={2.600} strokeLinecap="round" strokeDasharray="0.1 5.500" />
      <path d="M21.500 22 L25 26 L28 21.500" fill="none" {...line} />
      <path d="M36 4 L37.600 8.400 L42 10 L37.600 11.600 L36 16 L34.400 11.600 L30 10 L34.400 8.400 Z" fill="#ffd23f" {...line} strokeWidth={2} />
    </Svg>
  );
}

/** ホームへ: おうち。 */
export function HomeIcon(p: IconProps) {
  return (
    <Svg {...p}>
      <path d="M8 23 V41 C8 42.500 9 43.500 10.500 43.500 H37.500 C39 43.500 40 42.500 40 41 V23" fill="#fff7ae" {...line} strokeWidth={3} />
      <path d="M3.500 25 L24 6 L44.500 25" fill="none" stroke={INK} strokeWidth={8.500} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M3.500 25 L24 6 L44.500 25" fill="none" stroke="#ff8a3c" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M19.500 43 V32 C19.500 30.500 20.500 29.500 22 29.500 H26 C27.500 29.500 28.500 30.500 28.500 32 V43" fill="#ff8fb4" {...line} strokeWidth={3} />
    </Svg>
  );
}
