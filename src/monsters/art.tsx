import type { ReactNode } from 'react';
import { GEM_COLORS } from '../data/monsters';

/**
 * かけモン19ひきのインラインSVG。
 * 色は CSS 変数（--a --b --c --d --o）で受けとるので、色違いは変数を差し替えるだけ。
 */
export const A = 'var(--a)';
export const B = 'var(--b)';
export const C = 'var(--c)';
export const D = 'var(--d)';
export const O = 'var(--o)';

export const line = { stroke: O, strokeWidth: 5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
export const flat = { stroke: 'none' } as const;

export function Eye({ x, y, r = 10 }: { x: number; y: number; r?: number }) {
  return (
    <g className="mon-eye" stroke="none">
      <ellipse cx={x} cy={y} rx={r * 0.82} ry={r} fill="#2a1a36" />
      <circle cx={x - r * 0.22} cy={y - r * 0.38} r={r * 0.36} fill="#fff" />
      <circle cx={x + r * 0.3} cy={y + r * 0.4} r={r * 0.16} fill="#fff" opacity={0.85} />
    </g>
  );
}

export function Eyes({ x1, x2, y, r = 10, brave = false }: { x1: number; x2: number; y: number; r?: number; brave?: boolean }) {
  return (
    <>
      <Eye x={x1} y={y} r={r} />
      <Eye x={x2} y={y} r={r} />
      {brave && (
        <g stroke={O} strokeWidth={5} strokeLinecap="round" fill="none">
          <path d={`M${x1 - r - 4} ${y - r - 7} L${x1 + r} ${y - r - 1}`} />
          <path d={`M${x2 + r + 4} ${y - r - 7} L${x2 - r} ${y - r - 1}`} />
        </g>
      )}
    </>
  );
}

export function Blush({ x1, x2, y, r = 8 }: { x1: number; x2: number; y: number; r?: number }) {
  return (
    <g fill="#ff6f8e" opacity={0.55} stroke="none">
      <ellipse cx={x1} cy={y} rx={r} ry={r * 0.62} />
      <ellipse cx={x2} cy={y} rx={r} ry={r * 0.62} />
    </g>
  );
}

export function Shine({ x, y, rx = 7, ry = 13, rot = -25 }: { x: number; y: number; rx?: number; ry?: number; rot?: number }) {
  return <ellipse cx={x} cy={y} rx={rx} ry={ry} transform={`rotate(${rot} ${x} ${y})`} fill="#fff" opacity={0.45} stroke="none" />;
}

export function Smile({ x, y, w = 16, open = false }: { x: number; y: number; w?: number; open?: boolean }) {
  const d = `M${x - w / 2} ${y} Q${x} ${y + w * 0.62} ${x + w / 2} ${y}`;
  return open ? (
    <path d={`${d} Z`} fill="#b8324f" stroke={O} strokeWidth={3.5} strokeLinejoin="round" />
  ) : (
    <path d={d} fill="none" stroke={O} strokeWidth={3.5} strokeLinecap="round" />
  );
}

export function CatMouth({ x, y }: { x: number; y: number }) {
  return (
    <path
      d={`M${x - 9} ${y} Q${x - 4.5} ${y + 7} ${x} ${y} Q${x + 4.5} ${y + 7} ${x + 9} ${y}`}
      fill="none"
      stroke={O}
      strokeWidth={3.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

/* ───────── あいぼう: ほのお ───────── */

export function Homuri() {
  return (
    <g {...line}>
      {/* しっぽ＋ほのお */}
      <path d="M128 160 C165 168 188 140 176 108 C172 128 158 138 140 138 Z" fill={A} />
      <path className="mon-flame" d="M176 112 C160 98 168 78 178 62 C182 80 198 88 192 108 C189 118 180 118 176 112 Z" fill={C} />
      <path d="M181 106 C175 98 179 90 182 84 C185 92 190 96 187 104 Z" fill="#fff" opacity={0.7} {...flat} />
      {/* みみ */}
      <path d="M58 82 L44 26 L96 56 Z" fill={A} />
      <path d="M142 82 L156 26 L104 56 Z" fill={A} />
      <path d="M61 70 L54 41 L80 56 Z" fill={D} {...flat} />
      <path d="M139 70 L146 41 L120 56 Z" fill={D} {...flat} />
      {/* あし・からだ */}
      <ellipse cx={80} cy={184} rx={15} ry={9} fill={A} />
      <ellipse cx={120} cy={184} rx={15} ry={9} fill={A} />
      <ellipse cx={100} cy={152} rx={40} ry={34} fill={A} />
      <ellipse cx={100} cy={160} rx={24} ry={22} fill={B} {...flat} />
      <ellipse cx={63} cy={150} rx={10} ry={14} transform="rotate(20 63 150)" fill={A} />
      <ellipse cx={137} cy={150} rx={10} ry={14} transform="rotate(-20 137 150)" fill={A} />
      {/* あたま */}
      <ellipse cx={100} cy={94} rx={54} ry={46} fill={A} />
      <ellipse cx={100} cy={113} rx={25} ry={15} fill={B} {...flat} />
      <path className="mon-flame" d="M100 54 C86 42 94 26 102 12 C106 28 120 34 114 50 C111 58 104 58 100 54 Z" fill={C} />
      <Shine x={66} y={72} />
      <Eyes x1={78} x2={122} y={94} r={11} />
      <ellipse cx={100} cy={106} rx={5} ry={3.5} fill={O} {...flat} />
      <CatMouth x={100} y={113} />
      <Blush x1={61} x2={139} y={109} />
    </g>
  );
}

export function Homurao() {
  return (
    <g {...line}>
      {/* しっぽ＋大きなほのお */}
      <path d="M130 158 C170 172 194 138 180 98 C176 122 162 134 142 132 Z" fill={A} />
      <path className="mon-flame" d="M178 102 C158 86 166 58 180 38 C184 60 200 70 195 96 C191 110 183 110 178 102 Z" fill={C} />
      <path d="M183 96 C175 86 180 74 184 66 C187 78 193 82 190 94 Z" fill="#fff" opacity={0.7} {...flat} />
      {/* みみ */}
      <path d="M60 78 L40 14 L98 50 Z" fill={A} />
      <path d="M140 78 L160 14 L102 50 Z" fill={A} />
      <path d="M63 66 L52 33 L82 52 Z" fill={D} {...flat} />
      <path d="M137 66 L148 33 L118 52 Z" fill={D} {...flat} />
      {/* あし・からだ */}
      <ellipse cx={78} cy={186} rx={17} ry={10} fill={A} />
      <ellipse cx={122} cy={186} rx={17} ry={10} fill={A} />
      <ellipse cx={100} cy={150} rx={44} ry={38} fill={A} />
      <ellipse cx={100} cy={160} rx={26} ry={24} fill={B} {...flat} />
      <ellipse cx={57} cy={148} rx={12} ry={17} transform="rotate(25 57 148)" fill={A} />
      <ellipse cx={143} cy={148} rx={12} ry={17} transform="rotate(-25 143 148)" fill={A} />
      {/* ほのおの たてがみ */}
      <path className="mon-flame" d="M50 110 L38 134 L62 126 L64 148 L83 132 L100 152 L117 132 L136 148 L138 126 L162 134 L150 110 Z" fill={C} />
      {/* あたま */}
      <ellipse cx={100} cy={88} rx={52} ry={44} fill={A} />
      <ellipse cx={100} cy={107} rx={24} ry={14} fill={B} {...flat} />
      <path className="mon-flame" d="M76 54 C66 46 70 34 76 24 C79 36 89 40 85 50 Z" fill={C} />
      <path className="mon-flame" d="M124 54 C134 46 130 34 124 24 C121 36 111 40 115 50 Z" fill={C} />
      <path className="mon-flame" d="M100 50 C84 36 94 16 103 3 C108 20 124 28 117 46 C113 55 104 55 100 50 Z" fill={C} />
      <path d="M100 60 L105.5 67 L100 75 L94.5 67 Z" fill={D} {...flat} />
      <Shine x={64} y={72} />
      <Eyes x1={78} x2={122} y={90} r={11} brave />
      <ellipse cx={100} cy={101} rx={5} ry={3.5} fill={O} {...flat} />
      <Smile x={100} y={108} w={20} />
      <path d="M105 111.5 L107.5 119 L110.5 109.5 Z" fill="#fff" stroke={O} strokeWidth={2} />
      <Blush x1={62} x2={138} y={104} r={7} />
    </g>
  );
}

/* ───────── あいぼう: みず ───────── */

export function Shizupi() {
  return (
    <g {...line}>
      {/* あわ */}
      <circle cx={170} cy={58} r={7} fill="#fff" opacity={0.7} stroke={D} strokeWidth={3} />
      <circle cx={183} cy={40} r={4.5} fill="#fff" opacity={0.7} stroke={D} strokeWidth={3} />
      {/* おびれ */}
      <path d="M132 168 C158 160 176 172 186 154 C192 176 180 192 160 190 C148 190 138 182 132 176 Z" fill={C} />
      {/* からだ */}
      <ellipse cx={100} cy={158} rx={46} ry={29} fill={A} />
      <ellipse cx={97} cy={166} rx={28} ry={17} fill={B} {...flat} />
      <path d="M62 150 C42 152 34 168 44 178 C54 174 63 166 68 160 Z" fill={A} />
      <path d="M138 150 C158 152 166 168 156 178 C146 174 137 166 132 160 Z" fill={A} />
      {/* ひれみみ */}
      <path d="M52 86 C30 76 22 90 26 108 C36 101 46 101 53 105 Z" fill={C} />
      <path d="M148 86 C170 76 178 90 174 108 C164 101 154 101 147 105 Z" fill={C} />
      {/* しずくの あたま */}
      <path d="M106 10 C100 32 48 60 48 98 C48 126 72 142 100 142 C128 142 152 126 152 98 C152 66 122 46 114 30 C111 23 110 16 106 10 Z" fill={A} />
      <ellipse cx={100} cy={112} rx={31} ry={20} fill={B} {...flat} />
      <Shine x={76} y={68} rx={8} ry={15} rot={28} />
      <Eyes x1={76} x2={124} y={100} r={11} />
      <ellipse cx={100} cy={110} rx={4.5} ry={3} fill={O} {...flat} />
      <CatMouth x={100} y={116} />
      <Blush x1={60} x2={140} y={115} />
    </g>
  );
}

export function Shizuryu() {
  return (
    <g {...line}>
      {/* しっぽ＋おびれ */}
      <path d="M118 176 C150 196 196 178 190 138 C188 122 176 116 168 122 C178 132 174 156 150 158 C138 158 128 152 122 148 Z" fill={A} />
      <path d="M169 124 C157 110 160 94 172 85 C175 98 187 102 191 114 C185 119 177 122 169 124 Z" fill={C} />
      {/* あし・からだ */}
      <ellipse cx={78} cy={188} rx={15} ry={8} fill={A} />
      <ellipse cx={118} cy={188} rx={15} ry={8} fill={A} />
      <ellipse cx={98} cy={150} rx={40} ry={39} fill={A} />
      <ellipse cx={96} cy={158} rx={24} ry={27} fill={B} {...flat} />
      <g stroke={D} strokeWidth={3} fill="none">
        <path d="M78 148 H114" />
        <path d="M74 161 H118" />
        <path d="M80 174 H112" />
      </g>
      <path d="M62 132 C38 128 26 146 34 163 C46 157 58 151 67 147 Z" fill={C} />
      <path d="M134 132 C158 128 170 146 162 163 C150 157 138 151 129 147 Z" fill={C} />
      {/* ひれみみ */}
      <path d="M50 72 C24 58 12 78 19 100 C31 91 44 91 51 95 Z" fill={C} />
      <path d="M150 72 C176 58 188 78 181 100 C169 91 156 91 149 95 Z" fill={C} />
      <g stroke={O} strokeWidth={2.5} fill="none" opacity={0.6}>
        <path d="M46 78 L26 84" />
        <path d="M154 78 L174 84" />
      </g>
      {/* つの */}
      <path d="M68 46 C52 36 50 20 56 8 C62 22 75 27 80 40 Z" fill={C} />
      <path d="M132 46 C148 36 150 20 144 8 C138 22 125 27 120 40 Z" fill={C} />
      {/* あたま */}
      <path d="M100 30 C134 30 154 52 154 82 C154 110 130 126 100 126 C70 126 46 110 46 82 C46 52 66 30 100 30 Z" fill={A} />
      <path d="M100 40 C86 28 94 13 104 2 C106 16 120 24 114 37 Z" fill={D} />
      <ellipse cx={100} cy={100} rx={30} ry={17} fill={B} {...flat} />
      <circle cx={100} cy={60} r={6.5} fill={D} strokeWidth={3} />
      <Shine x={64} y={62} />
      <Eyes x1={76} x2={124} y={84} r={11} brave />
      <circle cx={95} cy={98} r={2} fill={O} {...flat} />
      <circle cx={105} cy={98} r={2} fill={O} {...flat} />
      <Smile x={100} y={105} w={22} />
      <path d="M106 109 L108.5 116 L111.5 107 Z" fill="#fff" stroke={O} strokeWidth={2} />
      <g stroke={C} strokeWidth={4} fill="none">
        <path d="M70 104 C54 108 46 118 44 130" />
        <path d="M130 104 C146 108 154 118 156 130" />
      </g>
      <Blush x1={60} x2={140} y={98} r={7} />
    </g>
  );
}

/* ───────── あいぼう: くさ ───────── */

export function Happan() {
  return (
    <g {...line}>
      {/* はっぱの しっぽ */}
      <path d="M138 164 C156 148 176 154 180 172 C164 182 148 180 138 170 Z" fill={C} />
      {/* みみ */}
      <circle cx={57} cy={54} r={19} fill={A} />
      <circle cx={143} cy={54} r={19} fill={A} />
      <circle cx={57} cy={54} r={9} fill={C} {...flat} />
      <circle cx={143} cy={54} r={9} fill={C} {...flat} />
      {/* あし・からだ */}
      <ellipse cx={80} cy={186} rx={15} ry={9} fill={A} />
      <ellipse cx={120} cy={186} rx={15} ry={9} fill={A} />
      <ellipse cx={100} cy={154} rx={42} ry={34} fill={A} />
      <ellipse cx={100} cy={161} rx={26} ry={22} fill={B} {...flat} />
      <ellipse cx={62} cy={150} rx={10} ry={14} transform="rotate(20 62 150)" fill={A} />
      <ellipse cx={138} cy={150} rx={10} ry={14} transform="rotate(-20 138 150)" fill={A} />
      {/* あたま */}
      <ellipse cx={100} cy={94} rx={56} ry={48} fill={A} />
      <ellipse cx={76} cy={95} rx={17} ry={20} transform="rotate(-14 76 95)" fill={B} {...flat} />
      <ellipse cx={124} cy={95} rx={17} ry={20} transform="rotate(14 124 95)" fill={B} {...flat} />
      <ellipse cx={100} cy={114} rx={20} ry={13} fill={B} {...flat} />
      {/* ふたば */}
      <path d="M100 48 L100 30" fill="none" />
      <path d="M100 32 C84 30 72 19 71 6 C88 5 100 16 100 32 Z" fill={C} />
      <path d="M100 32 C116 30 128 19 129 6 C112 5 100 16 100 32 Z" fill={C} />
      <g stroke="#fff" strokeWidth={2.5} opacity={0.5} fill="none">
        <path d="M95 26 C89 20 83 14 77 10" />
        <path d="M105 26 C111 20 117 14 123 10" />
      </g>
      <Shine x={60} y={78} />
      <Eyes x1={76} x2={124} y={95} r={10} />
      <ellipse cx={100} cy={107} rx={6} ry={4} fill={O} {...flat} />
      <Smile x={100} y={115} w={16} />
      <Blush x1={58} x2={142} y={112} />
    </g>
  );
}

export function Moripan() {
  const petals = [0, 72, 144, 216, 288];
  return (
    <g {...line}>
      {/* 大きな はっぱの しっぽ */}
      <path d="M136 168 C160 138 190 146 196 170 C176 192 150 188 136 174 Z" fill={C} />
      <path d="M142 170 C160 163 178 163 190 169" fill="none" stroke="#fff" strokeWidth={2.5} opacity={0.5} />
      {/* みみ */}
      <circle cx={54} cy={50} r={20} fill={A} />
      <circle cx={146} cy={50} r={20} fill={A} />
      <circle cx={54} cy={50} r={10} fill={C} {...flat} />
      <circle cx={146} cy={50} r={10} fill={C} {...flat} />
      {/* あし・からだ */}
      <ellipse cx={76} cy={188} rx={18} ry={10} fill={A} />
      <ellipse cx={124} cy={188} rx={18} ry={10} fill={A} />
      <ellipse cx={100} cy={152} rx={46} ry={38} fill={A} />
      <ellipse cx={100} cy={162} rx={28} ry={24} fill={B} {...flat} />
      <path d="M100 150 C110 156 110 170 100 176 C90 170 90 156 100 150 Z" fill={C} strokeWidth={3} />
      <ellipse cx={55} cy={148} rx={13} ry={18} transform="rotate(25 55 148)" fill={A} />
      <ellipse cx={145} cy={148} rx={13} ry={18} transform="rotate(-25 145 148)" fill={A} />
      {/* はっぱの えりまき */}
      <path d="M48 114 C54 138 72 142 82 130 C86 146 100 152 100 152 C100 152 114 146 118 130 C128 142 146 138 152 114 Z" fill={C} />
      {/* あたま */}
      <ellipse cx={100} cy={88} rx={54} ry={46} fill={A} />
      <ellipse cx={76} cy={90} rx={17} ry={20} transform="rotate(-14 76 90)" fill={B} {...flat} />
      <ellipse cx={124} cy={90} rx={17} ry={20} transform="rotate(14 124 90)" fill={B} {...flat} />
      <ellipse cx={100} cy={109} rx={20} ry={13} fill={B} {...flat} />
      {/* 5まいの はな */}
      <path d="M84 46 C70 46 60 38 58 27 C72 25 82 33 84 46 Z" fill={C} />
      <path d="M116 46 C130 46 140 38 142 27 C128 25 118 33 116 46 Z" fill={C} />
      <g strokeWidth={3.5}>
        {petals.map((deg) => (
          <ellipse key={deg} cx={100} cy={18} rx={9} ry={11} transform={`rotate(${deg} 100 32)`} fill={D} />
        ))}
        <circle cx={100} cy={32} r={7.5} fill="#ffd23f" />
      </g>
      <Shine x={60} y={74} />
      <Eyes x1={76} x2={124} y={90} r={10} brave />
      <ellipse cx={100} cy={102} rx={6} ry={4} fill={O} {...flat} />
      <Smile x={100} y={110} w={18} />
      <Blush x1={58} x2={142} y={106} r={7} />
    </g>
  );
}

/* ───────── やせいモン ───────── */

export function Hitoden() {
  const star = '100,30 121,73 170,80 135,115 144,164 100,141 56,164 65,115 30,80 79,73';
  return (
    <g {...line}>
      <polygon points={star} fill={O} stroke={O} strokeWidth={36} />
      <polygon points={star} fill={A} stroke={A} strokeWidth={26} />
      <polygon points="100,62 111,88 138,92 118,112 123,140 100,127 77,140 82,112 62,92 89,88" fill={B} stroke={B} strokeWidth={10} opacity={0.75} />
      <g fill={C} {...flat}>
        <circle cx={100} cy={36} r={6} />
        <circle cx={162} cy={82} r={6} />
        <circle cx={139} cy={156} r={6} />
        <circle cx={61} cy={156} r={6} />
        <circle cx={38} cy={82} r={6} />
      </g>
      <Shine x={76} y={58} rx={5} ry={10} rot={30} />
      <Eyes x1={84} x2={116} y={98} r={10} />
      <Smile x={100} y={111} w={18} open />
      <Blush x1={69} x2={131} y={112} r={7} />
    </g>
  );
}

export function Tebukuron() {
  const shapes: ReactNode = (
    <>
      <rect x={54} y={46} width={22} height={70} rx={11} />
      <rect x={77} y={26} width={22} height={84} rx={11} />
      <rect x={100} y={30} width={22} height={84} rx={11} />
      <rect x={123} y={48} width={22} height={70} rx={11} />
      <rect x={140} y={92} width={24} height={52} rx={12} transform="rotate(40 152 140)" />
      <rect x={54} y={84} width={91} height={82} rx={22} />
    </>
  );
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      {/* おばけの すそ */}
      <path d="M54 172 Q63 198 72 178 Q81 198 90 178 Q99 198 108 178 Q117 198 126 178 Q136 196 145 172 Z" fill={A} stroke={O} strokeWidth={5} />
      {/* てぶくろ（ゆび5ほん） */}
      <g fill={O} stroke={O} strokeWidth={10}>{shapes}</g>
      <g fill={A} stroke="none">{shapes}</g>
      <ellipse cx={99} cy={126} rx={32} ry={26} fill={B} opacity={0.6} />
      {/* そでぐち */}
      <rect x={48} y={152} width={103} height={24} rx={10} fill={C} stroke={O} strokeWidth={5} />
      <path d="M99.5 156 L102 161.5 L108 162 L103.500 166 L105 172 L99.5 168.800 L94 172 L95.500 166 L91 162 L97 161.500 Z" fill={D} stroke="none" />
      <Shine x={65} y={64} rx={3.5} ry={10} rot={0} />
      <Shine x={88} y={46} rx={3.5} ry={11} rot={0} />
      <Eyes x1={84} x2={116} y={118} r={9.5} />
      <path d="M92 132 Q99.500 141 107 132 Z" fill="#b8324f" stroke={O} strokeWidth={3.5} />
      <path d="M96.500 136.500 Q99.500 142 103 136.500 Z" fill="#ff8fa3" stroke="none" />
      <Blush x1={70} x2={130} y={130} r={7} />
    </g>
  );
}

export function Hanago() {
  const petals = [0, 72, 144, 216, 288];
  return (
    <g {...line}>
      {/* あし・くき・はっぱの うで */}
      <ellipse cx={87} cy={188} rx={13} ry={7} fill={C} />
      <ellipse cx={113} cy={188} rx={13} ry={7} fill={C} />
      <path d="M82 150 C62 138 44 148 40 166 C58 172 74 168 86 158 Z" fill={C} />
      <path d="M118 150 C138 138 156 148 160 166 C142 172 126 168 114 158 Z" fill={C} />
      <path d="M84 124 C76 150 76 172 86 186 H114 C124 172 124 150 116 124 Z" fill={C} />
      <g stroke="#fff" strokeWidth={2.5} opacity={0.45} fill="none">
        <path d="M48 163 C60 160 70 158 80 154" />
        <path d="M152 163 C140 160 130 158 120 154" />
      </g>
      {/* はなびら5まい */}
      {petals.map((deg) => (
        <ellipse key={deg} cx={100} cy={40} rx={23} ry={28} transform={`rotate(${deg} 100 82)`} fill={A} />
      ))}
      {petals.map((deg) => (
        <ellipse key={deg} cx={100} cy={32} rx={7} ry={11} transform={`rotate(${deg} 100 82)`} fill={D} opacity={0.55} {...flat} />
      ))}
      {/* かお */}
      <circle cx={100} cy={82} r={35} fill={B} />
      <Shine x={80} y={62} rx={5} ry={9} rot={35} />
      <Eyes x1={86} x2={114} y={80} r={9.500} />
      <Smile x={100} y={93} w={18} open />
      <Blush x1={74} x2={126} y={93} r={7} />
    </g>
  );
}

export function Chikutan() {
  const ticks = Array.from({ length: 12 }, (_, i) => i * 30);
  return (
    <g {...line}>
      {/* めざましの ベル */}
      <path d="M62 32 Q100 2 138 32" fill="none" />
      <circle cx={100} cy={17} r={6.5} fill={C} />
      <circle cx={60} cy={42} r={17} fill={D} />
      <circle cx={140} cy={42} r={17} fill={D} />
      <Shine x={54} y={36} rx={3.5} ry={7} rot={35} />
      <Shine x={134} y={36} rx={3.5} ry={7} rot={35} />
      {/* あし */}
      <ellipse cx={80} cy={184} rx={14} ry={7.5} fill={C} />
      <ellipse cx={120} cy={184} rx={14} ry={7.5} fill={C} />
      {/* からだ・はね */}
      <circle cx={100} cy={110} r={70} fill={A} />
      <path d="M33 102 C12 110 12 138 29 149 C40 139 43 120 41 106 Z" fill={A} />
      <path d="M167 102 C188 110 188 138 171 149 C160 139 157 120 159 106 Z" fill={A} />
      {/* おなかの とけい（5ふん めもり） */}
      <circle cx={100} cy={134} r={37} fill={B} />
      <g stroke={O} strokeWidth={3} opacity={0.7}>
        {ticks.map((deg) => (
          <path key={deg} d="M100 102 L100 108" transform={`rotate(${deg} 100 134)`} />
        ))}
      </g>
      <path d="M100 134 L100 110" stroke={C} strokeWidth={5} fill="none" />
      <path d="M100 134 L116 143" stroke={C} strokeWidth={5} fill="none" />
      <circle cx={100} cy={134} r={4.5} fill={O} {...flat} />
      {/* かお */}
      <Shine x={56} y={74} />
      <Eyes x1={78} x2={122} y={72} r={10.500} />
      <path d="M91 81 L109 81 L100 94 Z" fill={C} strokeWidth={3.5} />
      <Blush x1={60} x2={140} y={86} />
    </g>
  );
}

export function Tentogo() {
  return (
    <g {...line}>
      {/* しょっかく */}
      <path d="M84 54 C78 36 68 28 58 24" fill="none" />
      <path d="M116 54 C122 36 132 28 142 24" fill="none" />
      <circle className="mon-flame" cx={56} cy={22} r={8.5} fill={D} />
      <circle className="mon-flame" cx={144} cy={22} r={8.5} fill={D} />
      {/* あし */}
      <g strokeWidth={6} fill="none">
        <path d="M44 118 L24 112" />
        <path d="M40 140 L20 146" />
        <path d="M52 162 L36 178" />
        <path d="M156 118 L176 112" />
        <path d="M160 140 L180 146" />
        <path d="M148 162 L164 178" />
      </g>
      {/* こうら＋ほし5こ */}
      <circle cx={100} cy={120} r={66} fill={A} />
      <path d="M100 104 V186" fill="none" strokeWidth={4} />
      <g fill={C} {...flat}>
        <circle cx={100} cy={148} r={11} />
        <circle cx={63} cy={134} r={11} />
        <circle cx={137} cy={134} r={11} />
        <circle cx={76} cy={168} r={8.5} />
        <circle cx={124} cy={168} r={8.5} />
      </g>
      <Shine x={52} y={104} rx={7} ry={13} rot={35} />
      {/* あたま */}
      <ellipse cx={100} cy={82} rx={46} ry={37} fill={C} />
      <ellipse cx={100} cy={90} rx={33} ry={24} fill={B} {...flat} />
      <Eyes x1={86} x2={114} y={86} r={9.500} />
      <Smile x={100} y={99} w={15} />
      <Blush x1={73} x2={127} y={98} r={6.500} />
    </g>
  );
}

/* ───────── ★2 レア・★3 スーパーレア ───────── */

const RAINBOW = ['#ff7aa8', '#ffb347', '#ffe066', '#7bd86a', '#6ac6ff'];

export function starPoints(x: number, y: number, r: number, inner = 0.45): string {
  return Array.from({ length: 10 }, (_, i) => {
    const rad = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * inner;
    return `${(x + Math.cos(rad) * rr).toFixed(1)},${(y + Math.sin(rad) * rr).toFixed(1)}`;
  }).join(' ');
}

function Star({ x, y, r, fill = C, outlined = false }: { x: number; y: number; r: number; fill?: string; outlined?: boolean }) {
  return outlined ? (
    <polygon points={starPoints(x, y, r)} fill={fill} stroke={O} strokeWidth={3.5} strokeLinejoin="round" />
  ) : (
    <polygon points={starPoints(x, y, r)} fill={fill} stroke="none" />
  );
}

/** 5まいの はなびら。 */
function Flower5({ x, y, r, fill = C, center = D }: { x: number; y: number; r: number; fill?: string; center?: string }) {
  return (
    <g>
      {[0, 72, 144, 216, 288].map((deg) => (
        <ellipse key={deg} cx={x} cy={y - r * 0.62} rx={r * 0.42} ry={r * 0.6} transform={`rotate(${deg} ${x} ${y})`} fill={fill} stroke={O} strokeWidth={2.5} />
      ))}
      <circle cx={x} cy={y} r={r * 0.26} fill={center} stroke="none" />
    </g>
  );
}

/** ★2 コイノボン: そらを およぐ こいのぼり。5しょくの うろこ。 */
export function Koinobon() {
  const scales: [number, number][] = [[82, 122], [100, 122], [118, 122], [91, 138], [109, 138]];
  return (
    <g {...line}>
      {/* おびれ */}
      <path d="M100 150 L62 190 Q100 176 138 190 Z" fill={C} />
      {/* むなびれ */}
      <path d="M56 100 C28 100 20 124 34 138 C46 130 54 118 58 108 Z" fill={C} />
      <path d="M144 100 C172 100 180 124 166 138 C154 130 146 118 142 108 Z" fill={C} />
      {/* せびれ */}
      <path className="mon-flame" d="M100 36 C88 24 94 10 103 3 C107 16 118 22 112 36 Z" fill={D} />
      {/* からだ */}
      <path d="M50 84 C50 20 150 20 150 84 L144 138 C140 172 60 172 56 138 Z" fill={A} />
      <path d="M64 112 C64 96 136 96 136 112 L132 138 C128 160 72 160 68 138 Z" fill={B} {...flat} />
      {/* うろこ 5まい */}
      {scales.map(([x, y], i) => (
        <path key={i} d={`M${x - 9} ${y - 4} a9 9 0 0 0 18 0 Z`} fill={RAINBOW[i]} stroke={O} strokeWidth={2.5} />
      ))}
      <Shine x={66} y={54} />
      {/* おおきな め */}
      <circle cx={78} cy={72} r={17} fill="#fff" strokeWidth={4} />
      <circle cx={122} cy={72} r={17} fill="#fff" strokeWidth={4} />
      <Eyes x1={79} x2={121} y={73} r={10.5} />
      <ellipse cx={100} cy={93} rx={7.5} ry={6} fill="#b8324f" strokeWidth={3.5} />
      <Blush x1={62} x2={138} y={94} r={7} />
    </g>
  );
}

/** ★2 サクコン: しっぽに 5まいの はなびらを つけた きつね。 */
export function Sakukon() {
  return (
    <g {...line}>
      {/* しっぽ */}
      <path d="M124 166 C176 180 200 132 180 92 C172 76 152 78 150 94 C160 116 148 134 124 138 Z" fill={A} />
      <path d="M180 92 C172 76 152 78 150 94 C156 104 164 108 174 106 Z" fill={B} {...flat} />
      <Flower5 x={168} y={96} r={17} />
      {/* みみ */}
      <path d="M58 72 L42 12 L94 44 Z" fill={A} />
      <path d="M142 72 L158 12 L106 44 Z" fill={A} />
      <path d="M61 60 L52 30 L80 47 Z" fill={C} {...flat} />
      <path d="M139 60 L148 30 L120 47 Z" fill={C} {...flat} />
      {/* あし・からだ */}
      <ellipse cx={80} cy={186} rx={16} ry={9.5} fill={A} />
      <ellipse cx={120} cy={186} rx={16} ry={9.5} fill={A} />
      <ellipse cx={100} cy={152} rx={38} ry={35} fill={A} />
      <ellipse cx={100} cy={160} rx={22} ry={22} fill={B} {...flat} />
      <ellipse cx={64} cy={150} rx={10} ry={15} transform="rotate(22 64 150)" fill={A} />
      <ellipse cx={136} cy={150} rx={10} ry={15} transform="rotate(-22 136 150)" fill={A} />
      {/* あたま */}
      <ellipse cx={100} cy={88} rx={55} ry={46} fill={A} />
      <path d="M50 98 C60 132 140 132 150 98 C132 110 116 98 100 106 C84 98 68 110 50 98 Z" fill={B} {...flat} />
      <Flower5 x={100} y={56} r={11} />
      <Shine x={62} y={72} />
      <Eyes x1={78} x2={122} y={90} r={11} />
      <ellipse cx={100} cy={102} rx={4.5} ry={3.2} fill={O} {...flat} />
      <CatMouth x={100} y={106} />
      <Blush x1={60} x2={140} y={105} r={7.5} />
    </g>
  );
}

/** ★2 ゴカクン: ごかっけいの すいしょうの きし。 */
export function Gokakun() {
  const outer = '100,30 168,80 142,160 58,160 32,80';
  const inner = '100,62 138,90 124,134 76,134 62,90';
  const spokes: [number, number, number, number][] = [[100, 30, 100, 62], [168, 80, 138, 90], [142, 160, 124, 134], [58, 160, 76, 134], [32, 80, 62, 90]];
  return (
    <g {...line}>
      {/* あし */}
      <ellipse cx={80} cy={186} rx={16} ry={9.5} fill={C} />
      <ellipse cx={120} cy={186} rx={16} ry={9.5} fill={C} />
      {/* すいしょうの からだ */}
      <polygon points={outer} fill={O} stroke={O} strokeWidth={20} />
      <polygon points={outer} fill={A} stroke={A} strokeWidth={10} />
      <polygon points={inner} fill={B} stroke={B} strokeWidth={6} opacity={0.85} />
      <g stroke={C} strokeWidth={3} opacity={0.55} fill="none">
        {spokes.map(([x1, y1, x2, y2], i) => (
          <path key={i} d={`M${x1} ${y1} L${x2} ${y2}`} />
        ))}
      </g>
      <path d="M52 78 L92 44" stroke="#fff" strokeWidth={7} opacity={0.5} fill="none" />
      {/* かんむりの ほうせき */}
      <path className="mon-flame" d="M100 6 L110 20 L100 34 L90 20 Z" fill={D} strokeWidth={4} />
      {/* かお */}
      <Eyes x1={86} x2={114} y={96} r={9.5} brave />
      <Smile x={100} y={110} w={16} />
      <Blush x1={72} x2={128} y={110} r={6} />
      {/* て と ごかっけいの たて */}
      <circle cx={160} cy={136} r={11} fill={A} />
      <polygon points="46,118 72,128 66,160 46,174 26,160 20,128" fill={D} strokeWidth={4.5} />
      <polygon points="46,130 60,136 57,154 46,162 35,154 32,136" fill={B} stroke="none" opacity={0.8} />
      <Star x={46} y={146} r={8} fill={C} />
    </g>
  );
}

/** ★2 ゴエンニャ: ごえんだまを もつ まねきねこ。 */
export function Goennya() {
  return (
    <g {...line}>
      {/* しっぽ */}
      <path d="M136 168 C166 172 176 150 166 134" fill="none" strokeWidth={15} />
      <path d="M136 168 C166 172 176 150 166 134" fill="none" stroke={A} strokeWidth={7} />
      {/* みみ */}
      <path d="M56 66 L46 16 L92 42 Z" fill={A} />
      <path d="M144 66 L154 16 L108 42 Z" fill={A} />
      <path d="M60 54 L55 32 L77 45 Z" fill={D} {...flat} />
      <path d="M140 54 L145 32 L123 45 Z" fill={D} {...flat} />
      {/* あし・からだ */}
      <ellipse cx={78} cy={186} rx={17} ry={9.5} fill={A} />
      <ellipse cx={122} cy={186} rx={17} ry={9.5} fill={A} />
      <ellipse cx={100} cy={152} rx={42} ry={36} fill={A} />
      {/* あたま */}
      <ellipse cx={100} cy={84} rx={55} ry={46} fill={A} />
      <path d="M48 70 C52 50 68 40 90 39 C86 56 70 68 50 78 Z" fill={C} {...flat} opacity={0.9} />
      {/* まねく て */}
      <ellipse cx={158} cy={98} rx={13} ry={19} transform="rotate(14 158 98)" fill={A} />
      <path d="M152 90 L156 84 M160 89 L163 83" stroke={O} strokeWidth={3} fill="none" />
      {/* くびわ と すず */}
      <path d="M62 120 Q100 138 138 120" fill="none" strokeWidth={13} />
      <path d="M62 120 Q100 138 138 120" fill="none" stroke={D} strokeWidth={6.5} />
      {/* ごえんだま */}
      <circle cx={100} cy={154} r={25} fill={C} />
      <circle cx={100} cy={154} r={18} fill="none" stroke="#fff" strokeWidth={2.5} opacity={0.7} />
      <circle cx={100} cy={154} r={7} fill={B} strokeWidth={3.5} />
      <Shine x={86} y={142} rx={3.5} ry={8} rot={40} />
      <ellipse cx={72} cy={156} rx={10} ry={12} fill={A} />
      {/* かお */}
      <Shine x={128} y={62} rot={25} />
      <Eyes x1={78} x2={122} y={86} r={11} />
      <path d="M96 97 L104 97 L100 102 Z" fill={D} strokeWidth={2.5} />
      <CatMouth x={100} y={103} />
      <g stroke={O} strokeWidth={3} fill="none">
        <path d="M58 96 L40 92 M58 103 L40 106" />
        <path d="M142 96 L160 92 M142 103 L160 106" />
      </g>
      <Blush x1={62} x2={138} y={102} r={7} />
    </g>
  );
}

/** ★3 リュウセイ: むねに 5つの ほしを もつ でんせつの りゅう。 */
export function Ryusei() {
  const belly: [number, number][] = [[100, 141], [116, 153], [110, 171], [90, 171], [84, 153]];
  return (
    <g {...line}>
      {/* つばさ */}
      <path d="M62 118 C26 108 6 74 12 34 C26 52 40 54 50 46 C50 64 58 76 72 82 Z" fill={D} />
      <path d="M138 118 C174 108 194 74 188 34 C174 52 160 54 150 46 C150 64 142 76 128 82 Z" fill={D} />
      <g stroke={O} strokeWidth={3} opacity={0.5} fill="none">
        <path d="M60 112 C40 92 28 70 22 50" />
        <path d="M140 112 C160 92 172 70 178 50" />
      </g>
      {/* しっぽ＋ほし */}
      <path d="M128 168 C168 184 198 152 182 118 C178 136 162 146 138 146 Z" fill={A} />
      <polygon className="mon-flame" points={starPoints(183, 108, 15)} fill={C} strokeWidth={4} />
      {/* あし・からだ */}
      <ellipse cx={78} cy={186} rx={18} ry={10} fill={A} />
      <ellipse cx={122} cy={186} rx={18} ry={10} fill={A} />
      <ellipse cx={100} cy={150} rx={44} ry={38} fill={A} />
      <ellipse cx={100} cy={157} rx={29} ry={27} fill={B} {...flat} />
      {belly.map(([x, y], i) => (
        <Star key={i} x={x} y={y} r={6.5} />
      ))}
      <ellipse cx={58} cy={146} rx={11} ry={16} transform="rotate(25 58 146)" fill={A} />
      <ellipse cx={142} cy={146} rx={11} ry={16} transform="rotate(-25 142 146)" fill={A} />
      {/* つの */}
      <path d="M66 54 L48 6 L88 42 Z" fill={C} />
      <path d="M134 54 L152 6 L112 42 Z" fill={C} />
      {/* あたま */}
      <ellipse cx={100} cy={86} rx={54} ry={44} fill={A} />
      <path className="mon-flame" d="M100 48 C86 36 94 18 103 6 C108 22 122 30 116 44 C112 52 104 52 100 48 Z" fill={D} />
      <ellipse cx={100} cy={106} rx={27} ry={15} fill={B} {...flat} />
      <Star x={100} y={64} r={8} outlined />
      <Shine x={62} y={70} />
      <Eyes x1={78} x2={122} y={88} r={11} brave />
      <circle cx={93} cy={101} r={2.2} fill={O} {...flat} />
      <circle cx={107} cy={101} r={2.2} fill={O} {...flat} />
      <Smile x={100} y={108} w={22} open />
      <path d="M92 109.5 L95 116 L98 110.5 Z" fill="#fff" stroke={O} strokeWidth={2} />
      <path d="M102 110.5 L105 116 L108 109.5 Z" fill="#fff" stroke={O} strokeWidth={2} />
      <Blush x1={60} x2={140} y={104} r={7} />
    </g>
  );
}

/** ★3 ニジペガ: にじの たてがみの でんせつの てんま。 */
export function Nijipega() {
  const lock = 'M0 0 C-13 8 -15 30 0 42 C13 30 13 10 0 0 Z';
  const mane: [number, number, number][] = [[118, 36, -150], [136, 46, -128], [148, 62, -106], [153, 82, -86], [150, 102, -66]];
  const tail: [number, number, number][] = [[138, 150, -128], [142, 160, -100], [138, 170, -72]];
  return (
    <g {...line}>
      {/* つばさ */}
      <path d="M58 128 C22 124 4 96 10 62 C20 76 28 78 36 72 C36 86 42 92 50 90 C50 102 56 108 66 110 Z" fill={B} />
      <path d="M142 128 C178 124 196 96 190 62 C180 76 172 78 164 72 C164 86 158 92 150 90 C150 102 144 108 134 110 Z" fill={B} />
      {/* にじの しっぽ */}
      {tail.map(([x, y, rot], i) => (
        <path key={i} d={lock} transform={`translate(${x} ${y}) rotate(${rot}) scale(1.15)`} fill={RAINBOW[i * 2]} strokeWidth={4} />
      ))}
      {/* あし・からだ */}
      <ellipse cx={80} cy={186} rx={15} ry={9.5} fill={C} />
      <ellipse cx={120} cy={186} rx={15} ry={9.5} fill={C} />
      <ellipse cx={100} cy={152} rx={40} ry={35} fill={A} />
      <Star x={100} y={160} r={10} fill={D} />
      {/* にじの たてがみ（5しょく） */}
      {mane.map(([x, y, rot], i) => (
        <path key={i} d={lock} transform={`translate(${x} ${y}) rotate(${rot})`} fill={RAINBOW[i]} strokeWidth={4} />
      ))}
      {/* みみ */}
      <path d="M60 60 L52 22 L84 44 Z" fill={A} />
      <path d="M63 52 L59 34 L75 45 Z" fill={D} {...flat} />
      <path d="M140 60 L148 22 L116 44 Z" fill={A} />
      <path d="M137 52 L141 34 L125 45 Z" fill={D} {...flat} />
      {/* あたま */}
      <ellipse cx={100} cy={88} rx={52} ry={44} fill={A} />
      <ellipse cx={100} cy={108} rx={25} ry={15} fill={B} {...flat} />
      {/* つの */}
      <path d="M90 52 L100 4 L110 52 Z" fill={C} />
      <path d="M95 36 L105 30 M93 46 L107 39" stroke={O} strokeWidth={2.5} fill="none" opacity={0.6} />
      {/* まえがみ */}
      <path d="M76 52 C84 40 100 44 104 54 C96 54 90 62 80 62 C74 62 72 56 76 52 Z" fill={RAINBOW[0]} strokeWidth={4} />
      <Shine x={62} y={74} />
      <Eyes x1={80} x2={120} y={90} r={11} />
      <g stroke={O} strokeWidth={3} fill="none">
        <path d="M68 82 L62 78 M70 77 L65 72" />
        <path d="M132 82 L138 78 M130 77 L135 72" />
      </g>
      <circle cx={94} cy={106} r={2} fill={O} {...flat} />
      <circle cx={106} cy={106} r={2} fill={O} {...flat} />
      <Smile x={100} y={111} w={14} />
      <Blush x1={64} x2={136} y={106} r={7.5} />
    </g>
  );
}

/** ★3 ミカヅキン: みかづきに のった ずきんの でんせつの うさぎ。 */
export function Mikazukin() {
  const cape: [number, number][] = [[76, 150], [124, 150], [84, 170], [116, 170], [100, 180]];
  return (
    <g {...line}>
      {/* みかづきの ゆりかご */}
      <path className="mon-flame" d="M14 112 C22 168 60 196 100 196 C140 196 178 168 186 112 C168 150 138 168 100 168 C62 168 32 150 14 112 Z" fill={C} />
      {/* みみ（ずきん） */}
      <path d="M72 62 C56 34 58 6 74 4 C90 6 94 34 90 58 Z" fill={A} />
      <path d="M75 52 C66 34 68 18 75 16 C83 18 85 34 82 50 Z" fill={B} {...flat} opacity={0.85} />
      <path d="M110 58 C108 32 116 8 134 8 C150 12 148 30 136 42 C130 48 130 56 128 62 Z" fill={A} />
      <path d="M118 52 C117 34 122 20 133 19 C141 21 139 30 131 38 C125 44 125 48 124 52 Z" fill={B} {...flat} opacity={0.85} />
      {/* マント と ほし5こ */}
      <path d="M60 128 C54 164 66 186 100 186 C134 186 146 164 140 128 Z" fill={A} />
      {cape.map(([x, y], i) => (
        <Star key={i} x={x} y={y} r={5.5} />
      ))}
      {/* て と ほしの つえ */}
      <Star x={100} y={146} r={15} fill={D} outlined />
      <circle cx={84} cy={150} r={8.5} fill={B} />
      <circle cx={116} cy={150} r={8.5} fill={B} />
      {/* ずきん と かお */}
      <ellipse cx={100} cy={94} rx={54} ry={46} fill={A} />
      <ellipse cx={100} cy={102} rx={40} ry={33} fill={B} strokeWidth={4} />
      <path d="M100 54 A10 10 0 1 0 110 66 A7.5 7.5 0 1 1 100 54 Z" fill={C} strokeWidth={2.5} />
      <Shine x={60} y={76} />
      <Eyes x1={84} x2={116} y={102} r={10.5} brave />
      <path d="M97 112 L103 112 L100 116 Z" fill="#ff8fa3" stroke={O} strokeWidth={2} />
      <CatMouth x={100} y={117} />
      <Blush x1={70} x2={130} y={114} r={7} />
    </g>
  );
}

/* ───────── ぬし: ゴッチ（viewBox 240） ───────── */

const GEM_X = [94, 120, 146];
const GEM_Y = [156, 178, 200];

/** gems: 光っている ほうせきの数（0〜9）または 1こずつの on/off。 */
export function Gotchi({ gems = 9 }: { gems?: number | boolean[] }) {
  const lit = (i: number) => (Array.isArray(gems) ? !!gems[i] : i < gems);
  const spikes = [82, 102, 120, 138, 158];
  const spikeY = [44, 36, 30, 36, 44];
  return (
    <g {...line} strokeWidth={5.500}>
      {/* しっぽ */}
      <path d="M186 190 C214 196 232 178 228 154 C222 166 210 170 198 166 Z" fill={A} />
      <path d="M228 156 L236 138 L220 146 Z" fill={C} />
      {/* つの */}
      <path d="M70 86 C50 72 44 48 52 28 C62 48 78 58 92 72 Z" fill={C} />
      <path d="M170 86 C190 72 196 48 188 28 C178 48 162 58 148 72 Z" fill={C} />
      {/* あし */}
      <ellipse cx={84} cy={222} rx={27} ry={12} fill={A} />
      <ellipse cx={156} cy={222} rx={27} ry={12} fill={A} />
      <g fill="#fff" strokeWidth={2.5}>
        <path d="M66 224 L70 232 L75 224 Z" />
        <path d="M80 226 L84 234 L89 226 Z" />
        <path d="M152 226 L156 234 L161 226 Z" />
        <path d="M166 224 L170 232 L175 224 Z" />
      </g>
      {/* からだ */}
      <path d="M40 150 C40 96 74 68 120 68 C166 68 200 96 200 150 C200 200 170 224 120 224 C70 224 40 200 40 150 Z" fill={A} />
      {/* うで */}
      <ellipse cx={36} cy={152} rx={19} ry={28} transform="rotate(14 36 152)" fill={A} />
      <ellipse cx={204} cy={152} rx={19} ry={28} transform="rotate(-14 204 152)" fill={A} />
      <g fill="#fff" strokeWidth={2.5}>
        <path d="M22 172 L24 182 L31 175 Z" />
        <path d="M33 177 L37 186 L42 177 Z" />
        <path d="M218 172 L216 182 L209 175 Z" />
        <path d="M207 177 L203 186 L198 177 Z" />
      </g>
      {/* おなか＋ほうせき9こ */}
      <ellipse cx={120} cy={178} rx={55} ry={40} fill={B} />
      {GEM_Y.map((gy, row) =>
        GEM_X.map((gx, col) => {
          const i = row * 3 + col;
          const on = lit(i);
          return (
            <g key={i} className={on ? 'gem gem-on' : 'gem'}>
              <path
                d={`M${gx} ${gy - 10} L${gx + 9} ${gy} L${gx} ${gy + 10} L${gx - 9} ${gy} Z`}
                fill={on ? GEM_COLORS[i] : '#b9b0c9'}
                strokeWidth={3}
                opacity={on ? 1 : 0.75}
              />
              {on && <path d={`M${gx - 3.500} ${gy - 1} L${gx} ${gy - 5.500}`} stroke="#fff" strokeWidth={2.5} fill="none" />}
            </g>
          );
        }),
      )}
      {/* おうかん（とげ5ほん） */}
      <path d="M86 80 L82 44 L95 60 L102 36 L111 58 L120 30 L129 58 L138 36 L145 60 L158 44 L154 80 Z" fill={C} />
      <g fill={D} strokeWidth={2.5}>
        {spikes.map((sx, i) => (
          <circle key={sx} cx={sx} cy={spikeY[i]} r={5} />
        ))}
      </g>
      <path d="M88 72 H152" fill="none" strokeWidth={3} opacity={0.5} />
      {/* かお */}
      <Shine x={66} y={104} rx={8} ry={15} />
      <Eyes x1={92} x2={148} y={106} r={13} brave />
      <path d="M96 124 Q120 142 144 124 Z" fill="#b8324f" strokeWidth={4} />
      <g fill="#fff" strokeWidth={2.5}>
        <path d="M102 125.500 L106 134 L111 127.500 Z" />
        <path d="M138 125.500 L134 134 L129 127.500 Z" />
      </g>
      <Blush x1={70} x2={170} y={124} r={9} />
    </g>
  );
}
