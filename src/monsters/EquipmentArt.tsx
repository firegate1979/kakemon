import type { ReactNode } from 'react';
import { SHOP_SLOTS, shopItem, type Equipment, type ShopItemId } from '../engine/shop';

const star = 'M0 -12 L3 -4 12 0 3 4 0 12 -3 4 -12 0 -3 -4Z';

const art: Record<ShopItemId, ReactNode> = {
  stick: <>
    <path d="M-11 34 L12 -39 Q16 -48 22 -43 L23 -37 16 -16 27 -23 30 -18 13 -5 0 38 Q-7 44 -11 34Z" fill="#b97342" />
    <path d="M-5 30 L16 -36" stroke="#f5c685" />
    <path d="M17 -22 Q32 -39 36 -28 Q35 -18 17 -22Z" fill="#8fde63" />
    <path d="M-9 28 L3 31 M-6 20 L6 23" stroke="#ffe1a6" />
  </>,
  'flame-sword': <>
    <path d="M-10 37 L-3 13 8 16 1 40Z" fill="#7a4762" />
    <path d="M-3 14 Q-14 1 0 -15 Q2 -5 8 -15 Q13 -25 15 -43 Q34 -26 23 -14 Q32 -18 32 -24 Q39 -1 12 16Z" fill="#ff865a" />
    <path d="M5 10 Q2 0 13 -9 L19 -25 Q24 -11 14 11Z" fill="#fff092" stroke="none" />
    <path d="M-13 9 Q1 7 18 18 L14 24 -15 15Z" fill="#ffd670" />
    <path d={star} transform="translate(30 -33) scale(.4)" fill="#fff3a4" stroke="none" />
  </>,
  'lightning-spear': <>
    <path d="M-10 40 L9 -15 17 -12 -3 43Z" fill="#795bb0" />
    <path d="M10 -17 L0 -21 24 -49 20 -30 34 -33 11 -5 14 -20Z" fill="#ffde50" />
    <path d="M9 -22 L24 -43" stroke="#fff9cf" />
    <path d="M-7 31 L1 34 M-4 24 L4 27" stroke="#c7a8fd" />
    <path d={star} transform="translate(32 -7) scale(.47)" fill="#fff49c" stroke="none" />
  </>,
  'ice-hammer': <>
    <path d="M-12 36 L6 -15 16 -12 -3 40Z" fill="#6374bd" />
    <path d="M-12 -35 L-2 -45 29 -33 35 -21 28 -5 -4 -16 -15 -24Z" fill="#8be6ff" />
    <path d="M-2 -45 L2 -31 35 -21 M2 -31 L-4 -16" fill="none" stroke="#e2fcff" />
    <path d={star} transform="translate(14 -25) scale(.56)" fill="#fff" stroke="none" />
    <path d="M-8 26 L1 30 M-5 18 L4 22" stroke="#daf4ff" />
  </>,
  'rainbow-sword': <>
    <path d="M-13 35 L-4 10 6 14 -3 40Z" fill="#66509c" />
    <path d="M-6 11 L2 -19 27 -45 27 -11 7 16Z" fill="#fc9db9" />
    <path d="M1 10 L12 -18 24 -38 20 -13 7 11" fill="#ffe480" stroke="none" />
    <path d="M6 11 L23 -30 23 -13 8 15Z" fill="#80dcfc" stroke="none" />
    <path d="M-14 8 L16 19 12 25 -16 14Z" fill="#ffe080" />
    <path d={star} transform="translate(34 -20) scale(.53)" fill="#fff1a6" stroke="none" />
  </>,
  'shell-shield': <>
    <path d="M0 26 C-10 18 -30 3 -23 -9 Q-24 -20 -13 -20 Q-7 -31 0 -23 Q9 -30 15 -20 Q25 -20 24 -8 C30 1 13 20 0 26Z" fill="#f8bcd9" />
    <path d="M0 19 L-15 -14 M0 19 L0 -17 M0 19 L15 -14" stroke="#ce77af" />
    <circle cy="2" r="6" fill="#fffbf3" />
  </>,
  'guard-shield': <>
    <path d="M-23 -16 Q-10 -19 0 -26 Q10 -19 23 -16 L20 6 Q16 20 0 27 Q-16 20 -20 6Z" fill="#9bb9df" />
    <path d="M-16 -10 L0 -18 16 -10 13 7 Q9 14 0 19 Q-9 14 -13 7Z" fill="#5479ac" />
    <path d={star} fill="#e0f7ff" stroke="none" />
  </>,
  'dragon-shield': <>
    <path d="M-24 -16 L-14 -26 0 -19 14 -26 24 -16 20 9 0 29 -20 9Z" fill="#65c69c" />
    <path d="M-15 -12 L-5 -8 0 -16 5 -8 15 -12 13 6 5 15 -5 15 -13 6Z" fill="#e7ec95" />
    <path d="M-10 1 L-5 4 M10 1 L5 4 M-3 10 H3" fill="none" />
  </>,
  'light-shield': <>
    <path d="M0 -28 L23 -15 23 7 0 29 -23 7 -23 -15Z" fill="#ffe689" />
    <path d="M0 -20 L16 -10 16 5 0 21 -16 5 -16 -10Z" fill="#fff8d6" />
    <path d={star} fill="#ffba55" stroke="#c7773e" />
    <path d={star} transform="translate(-25 -24) scale(.55)" fill="#fff9bc" stroke="none" />
  </>,
  lucky: <g fill="#87e389">
    <path d="M0 0 C-18 1 -16 -11 -7 -10 Q-5 -16 0 -8 Q5 -16 7 -10 C16 -11 18 1 0 0 C17 6 7 15 0 6 C-7 15 -17 6 0 0Z" />
    <path d="M0 4 L-3 13" stroke="#36795c" />
  </g>,
  life: <path d="M0 12 C-26 -3 -9 -20 0 -8 C9 -20 26 -3 0 12Z" fill="#fb80a7" />,
  peace: <>
    <path d="M0 -14 L11 -9 10 5 0 13 -10 5 -11 -9Z" fill="#a7dcff" />
    <path d="M-5 -1 L-1 3 6 -5" fill="none" stroke="#fff" />
  </>,
  quick: <>
    <circle r="12" fill="#ffdc72" />
    <path d="M-2 -8 L-6 1 0 1 -1 9 7 -3 1 -3 3 -8Z" fill="#a070c3" stroke="none" />
  </>,
  prey: <>
    <circle r="12" fill="#ffae70" />
    <circle r="7" fill="#fff3db" />
    <circle r="3" fill="#f67962" stroke="none" />
    <path d="M3 -3 L12 -12" stroke="#865d9f" />
  </>,
  revive: <>
    <path d="M-1 10 Q-19 4 -17 -9 Q-13 -11 -9 -5 Q-9 -14 -5 -12 Q1 -6 0 5 Q1 -6 5 -12 Q9 -14 9 -5 Q13 -11 17 -9 Q19 4 1 10Z" fill="#fff2da" stroke="#a8789e" />
    <path d={star} transform="scale(.62)" fill="#ffcf63" stroke="none" />
  </>,
  ribbon: <>
    <path d="M-4 3 Q-31 -18 -27 7 Q-26 17 -5 9 L-13 22 -2 18 0 7 Q13 19 23 13 Q33 5 26 -3 Q21 -12 4 2Z" fill="#fb88bb" />
    <path d="M-18 3 L-5 6 M7 5 L20 3" stroke="#ffd6eb" />
    <circle cy="6" r="6" fill="#ffbbda" />
  </>,
  'star-hat': <>
    <path d="M-20 10 L-9 -17 Q-2 -34 21 -25 L8 -19 18 10Z" fill="#8d83e9" />
    <ellipse cy="11" rx="27" ry="6" fill="#a69afa" />
    <path d={star} transform="translate(-1 -5) scale(.68)" fill="#ffed91" stroke="none" />
    <circle cx="21" cy="-25" r="5" fill="#ffdf74" />
  </>,
  sunglasses: <>
    <path d="M-34 -4 H34 M-8 0 Q0 -7 8 0" fill="none" strokeWidth="4" />
    <rect x="-29" y="-8" width="23" height="17" rx="8" fill="#5c4483" />
    <rect x="6" y="-8" width="23" height="17" rx="8" fill="#5c4483" />
    <path d="M-25 0 L-16 -4 M10 0 L19 -4" stroke="#e3beff" />
  </>,
  'flower-crown': <>
    <path d="M-32 10 Q0 -11 32 10 Q16 16 0 7 Q-16 16 -32 10Z" fill="#8cce85" />
    {[-22, 0, 22].map((x, i) => <g key={x} transform={`translate(${x} ${i === 1 ? 1 : 7})`}>
      <path d="M0 -5 Q-8 -13 -9 -5 Q-19 -1 -8 4 Q-8 14 0 8 Q8 14 8 4 Q19 -1 9 -5 Q8 -13 0 -5Z" fill={['#ffb1c9', '#fff1a0', '#bfaffe'][i]} />
      <circle r="3.8" fill="#ffcf69" stroke="none" />
    </g>)}
  </>,
  'gold-crown': <>
    <path d="M-24 13 L-27 -10 -12 -1 0 -18 12 -1 27 -10 24 13 Q0 21 -24 13Z" fill="#ffcf5f" />
    <path d="M-20 10 Q0 16 20 10" stroke="#fff4bb" />
    <path d={star} transform="scale(.54)" fill="#f58ebb" stroke="none" />
    <circle cx="-27" cy="-10" r="3.5" fill="#fff3ae" />
    <circle cx="27" cy="-10" r="3.5" fill="#fff3ae" />
  </>,
  'rainbow-cape': <>
    <path d="M-32 -21 Q1 -5 34 -23 Q41 21 59 48 Q17 61 -6 45 Q-31 54 -59 45 Q-41 13 -32 -21Z" fill="#f884a8" />
    <path d="M-38 1 Q-7 19 41 -3 L46 14 Q0 42 -43 22Z" fill="#ffdc7b" stroke="none" />
    <path d="M-46 25 Q-7 47 48 20 L55 40 Q8 62 -53 43Z" fill="#79dacc" stroke="none" />
  </>,
  'season-aura': <>
    <path d="M-62 37 Q-99 17 -78 -12 Q-76 4 -65 4 Q-57 -5 -58 -21 Q-38 2 -54 20 Q-44 21 -40 14 Q-43 34 -62 37Z" fill="#ffad6d" />
    <path d="M-69 28 Q-75 15 -64 11 Q-66 21 -56 20 Q-58 32 -69 28Z" fill="#fff0a0" stroke="none" />
    <path d="M62 35 L47 20 56 6 72 1 84 14 81 29Z" fill="#a8e7ff" />
    <path d="M64 7 V29 M54 13 L75 24 M75 13 L54 24" stroke="#fff" />
    <path d={star} transform="translate(76 -15) scale(.64)" fill="#c8f6ff" stroke="none" />
    <path d={star} transform="translate(-81 -19) scale(.5)" fill="#ffdb8e" stroke="none" />
  </>,
};

// Anchors use the partner art's 200 × 200 coordinates.
const anchors: Record<string, { head: number; eyes: number; chest: number; sides: number }> = {
  homuri: { head: 40, eyes: 91, chest: 153, sides: 140 },
  homurao: { head: 33, eyes: 87, chest: 151, sides: 141 },
  shizupi: { head: 46, eyes: 99, chest: 154, sides: 143 },
  shizuryu: { head: 34, eyes: 92, chest: 150, sides: 141 },
  happan: { head: 43, eyes: 91, chest: 149, sides: 141 },
  moripan: { head: 31, eyes: 94, chest: 153, sides: 143 },
};

export function EquipmentArt({ equipment, partnerId, behind = false }: { equipment: Equipment; partnerId: string; behind?: boolean }) {
  const anchor = anchors[partnerId] ?? anchors.homuri;
  return SHOP_SLOTS.map((slot) => {
    const item = shopItem(equipment[slot]);
    if (item?.slot !== slot) return null;
    const background = item.id === 'rainbow-cape' || item.id === 'season-aura';
    if (background !== behind) return null;
    const position = {
      weapon: `translate(168 ${anchor.sides - 6}) scale(.94)`,
      shield: `translate(41 ${anchor.sides + 4}) scale(.94)`,
      charm: `translate(100 ${anchor.chest})`,
      costume: background ? 'translate(100 131) scale(1.07)' : `translate(100 ${item.id === 'sunglasses' ? anchor.eyes : anchor.head})`,
    }[slot];
    return (
      <g key={slot} data-equipment={item.id} transform={position} fill="none" stroke="#4e3859" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <g className={slot === 'charm' ? 'gear-charm' : undefined}>{art[item.id]}</g>
      </g>
    );
  });
}
