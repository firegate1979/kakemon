import type { ReactNode } from 'react';
import { GEM_COLORS } from '../data/monsters';
import { A, B, Blush, C, CatMouth, D, Eye, Eyes, flat, line, O, Shine, Smile, starPoints } from './art';
import {
  bellyLayout,
  BODIES,
  crestLayout,
  maneLayout,
  orbitLayout,
  tailLayout,
  VIEW_MAX,
  type ArmKind,
  type BodyAnchors,
  type BodyKind,
  type BossSpec,
  type BundleKind,
  type CrestKind,
  type EarKind,
  type ExtraKind,
  type FaceKind,
  type ManeKind,
  type MarkKind,
  type MonSpec,
  type OrbitKind,
  type PatternKind,
  type TailKind,
} from './parts';

/**
 * モンビルダー: 設計図（MonSpec）から かけモンの SVG を くみたてる。
 * 色は CSS 変数（--a からだ / --b おなか / --c さし色 / --d アクセント / --o ふちどり）だけ。
 * かさねる じゅんばん: うかぶ部品 → はね → しっぽ → たてがみ → みみ → あたまの かざり → からだ → もよう → うで → かお → きらきら。
 */

const GOLD = '#ffd23f';

/* ───── 体の土台（8しゅるい）───── */

function Body({ kind }: { kind: BodyKind }) {
  const a = BODIES[kind];
  const belly = <ellipse cx={a.belly.cx} cy={a.belly.cy} rx={a.belly.rx} ry={a.belly.ry} fill={B} {...flat} />;
  const shine = <Shine x={a.shine[0]} y={a.shine[1]} />;
  switch (kind) {
    case 'kagaridai':
      return <><path d="M48 178 L41 116 L60 63 L82 75 L99 47 L118 75 L143 63 L160 116 L151 178 Q100 194 48 178 Z" fill={A} />{belly}{shine}</>;
    case 'tokeiban':
      return <><path d="M51 67 Q100 47 149 67 L163 110 L156 169 Q100 194 44 169 L37 110 Z" fill={A} />{belly}{shine}</>;
    case 'mikazuki':
      return <><path d="M112 50 C52 48 31 104 53 150 C75 196 144 202 164 153 C140 172 116 160 109 139 C101 114 146 84 112 50 Z" fill={A} />{belly}{shine}</>;
    case 'yoake':
      return <><path d="M43 166 Q32 137 56 103 L76 64 Q99 45 122 64 L144 103 Q168 137 157 166 Q100 196 43 166 Z" fill={A} />{belly}{shine}</>;
    case 'hako':
      return <><path d="M52 76 L144 65 Q151 66 157 80 L168 148 Q171 169 151 178 L54 187 Q38 185 36 166 L35 104 Q36 82 52 76 Z" fill={A} />{belly}{shine}</>;
    case 'kumogata':
      return <><path d="M44 165 C27 154 32 119 51 111 C49 86 69 72 85 77 C102 48 139 62 142 90 C165 92 176 119 162 136 C176 159 155 181 128 178 C96 193 55 185 44 165 Z" fill={A} />{belly}{shine}</>;
    case 'maru':
      return (
        <>
          <ellipse cx={76} cy={178} rx={16} ry={9} fill={A} />
          <ellipse cx={124} cy={178} rx={16} ry={9} fill={A} />
          <ellipse cx={100} cy={122} rx={60} ry={56} fill={A} />
          {belly}
          {shine}
        </>
      );
    case 'futa':
      return (
        <>
          <ellipse cx={80} cy={184} rx={15} ry={9} fill={A} />
          <ellipse cx={120} cy={184} rx={15} ry={9} fill={A} />
          <ellipse cx={100} cy={152} rx={40} ry={34} fill={A} />
          {belly}
          <ellipse cx={100} cy={92} rx={54} ry={46} fill={A} />
          <ellipse cx={100} cy={111} rx={24} ry={14} fill={B} {...flat} />
          {shine}
        </>
      );
    case 'shizuku':
      return (
        <>
          <ellipse cx={78} cy={182} rx={14} ry={8} fill={A} />
          <ellipse cx={122} cy={182} rx={14} ry={8} fill={A} />
          <path d="M100 26 C92 52 42 88 42 128 C42 162 68 182 100 182 C132 182 158 162 158 128 C158 88 108 52 100 26 Z" fill={A} />
          {belly}
          <Shine x={a.shine[0]} y={a.shine[1]} rx={7} ry={14} rot={30} />
        </>
      );
    case 'tamago':
      return (
        <>
          <ellipse cx={80} cy={182} rx={15} ry={8} fill={A} />
          <ellipse cx={120} cy={182} rx={15} ry={8} fill={A} />
          <ellipse cx={100} cy={116} rx={50} ry={64} fill={A} />
          {belly}
          {shine}
        </>
      );
    case 'yoko':
      return (
        <>
          <ellipse cx={62} cy={174} rx={13} ry={10} fill={A} />
          <ellipse cx={150} cy={174} rx={13} ry={10} fill={A} />
          <ellipse cx={104} cy={128} rx={70} ry={46} fill={A} />
          <ellipse cx={88} cy={178} rx={13} ry={10} fill={A} />
          <ellipse cx={124} cy={178} rx={13} ry={10} fill={A} />
          {belly}
          <ellipse cx={81} cy={136} rx={20} ry={12} fill={B} {...flat} />
          {shine}
        </>
      );
    case 'obake':
      return (
        <>
          <path
            d="M46 112 C46 64 68 40 100 40 C132 40 154 64 154 112 L154 164 C154 180 140 182 134 170 C128 160 118 160 113 170 C107 182 93 182 87 170 C82 160 72 160 66 170 C60 182 46 180 46 164 Z"
            fill={A}
          />
          {belly}
          {shine}
        </>
      );
    case 'kinoko':
      return (
        <>
          <ellipse cx={84} cy={184} rx={13} ry={8} fill={A} />
          <ellipse cx={116} cy={184} rx={13} ry={8} fill={A} />
          <path d="M72 122 C66 150 68 176 78 182 H122 C132 176 134 150 128 122 Z" fill={B} />
          <path d="M22 112 C22 64 60 36 100 36 C140 36 178 64 178 112 C178 128 160 132 100 132 C40 132 22 128 22 112 Z" fill={A} />
          <path d="M34 122 C60 128 140 128 166 122" fill="none" stroke={D} strokeWidth={4} opacity={0.7} />
          {shine}
        </>
      );
    case 'tori':
      return (
        <>
          <g fill={C} strokeWidth={3.5}>
            <path d="M74 176 L70 188 L80 184 L84 190 L88 184 L96 186 L92 176 Z" />
            <path d="M108 176 L104 186 L112 184 L116 190 L120 184 L130 188 L126 176 Z" />
          </g>
          <ellipse cx={100} cy={118} rx={56} ry={56} fill={A} />
          {belly}
          {shine}
        </>
      );
  }
}

/* ───── かお ───── */

function Face({ a, kind, oneEye }: { a: BodyAnchors; kind: FaceKind; oneEye: boolean }) {
  const { x1, x2, y, r } = a.eyes;
  const mx = a.mouth[0];
  const my = a.mouth[1];
  const eyes = oneEye ? (
    <g>
      <circle cx={mx} cy={y} r={r * 1.75} fill="#fff" strokeWidth={4} />
      <Eye x={mx} y={y + 1} r={r * 1.2} />
    </g>
  ) : kind === 'wink' ? (
    <><Eye x={x1} y={y} r={r} /><path d={`M${x2 - r} ${y} q${r} ${-r} ${r * 2} 0`} fill="none" /></>
  ) : kind === 'utouto' ? (
    <g fill="none" strokeWidth={4.5}>
      <path d={`M${x1 - r} ${y + 2} Q${x1} ${y - r} ${x1 + r} ${y + 2}`} />
      <path d={`M${x2 - r} ${y + 2} Q${x2} ${y - r} ${x2 + r} ${y + 2}`} />
    </g>
  ) : (
    <Eyes x1={x1} x2={x2} y={y} r={r} brave={kind === 'kiri'} />
  );
  const mouthY = oneEye ? my + 8 : my;
  let mouth: ReactNode;
  switch (kind) {
    case 'neko':
      mouth = (
        <>
          <ellipse cx={mx} cy={mouthY - 6} rx={4.5} ry={3} fill={O} {...flat} />
          <CatMouth x={mx} y={mouthY} />
        </>
      );
      break;
    case 'hoho':
      mouth = <Smile x={mx} y={mouthY - 4} w={27} open />;
      break;
    case 'muku':
      mouth = <ellipse cx={mx} cy={mouthY} rx={5} ry={4} fill={C} strokeWidth={2} />;
      break;
    case 'pakkun':
      mouth = <Smile x={mx} y={mouthY - 2} w={22} open />;
      break;
    case 'kiri':
      mouth = (
        <>
          <Smile x={mx} y={mouthY - 1} w={20} />
          <path d={`M${mx + 5} ${mouthY + 2.5} L${mx + 7.5} ${mouthY + 10} L${mx + 10.5} ${mouthY + 1} Z`} fill="#fff" stroke={O} strokeWidth={2} />
        </>
      );
      break;
    case 'kuchibashi':
      mouth = (
        <>
          <path d={`M${mx - 11} ${mouthY - 6} Q${mx} ${mouthY - 12} ${mx + 11} ${mouthY - 6} L${mx} ${mouthY + 9} Z`} fill={GOLD} strokeWidth={3.5} />
          <path d={`M${mx - 9} ${mouthY - 4} L${mx + 9} ${mouthY - 4}`} fill="none" strokeWidth={2.5} opacity={0.6} />
        </>
      );
      break;
    default:
      mouth = <Smile x={mx} y={mouthY - 1} w={16} />;
  }
  return (
    <>
      {eyes}
      {mouth}
      <Blush x1={a.cheeks.x1} x2={a.cheeks.x2} y={a.cheeks.y} r={7.5} />
    </>
  );
}

/* ───── あたまの かざり（crest）: 原点が ねもと、上（−y）へ のびる ───── */

function CrestPart({ kind, len: L, wid: W }: { kind: CrestKind; len: number; wid: number }) {
  const h = W / 2;
  switch (kind) {
    case 'tsuno':
      return (
        <>
          <path d={`M${-h} 6 C${-h * 0.8} ${-L * 0.5} ${-h * 0.2} ${-L * 0.9} 0 ${-L} C${h * 0.2} ${-L * 0.9} ${h * 0.8} ${-L * 0.5} ${h} 6 Z`} fill={C} />
          <g fill="none" stroke="#fff" strokeWidth={2.5} opacity={0.55}>
            <path d={`M${-h * 0.5} ${-L * 0.3} L${h * 0.5} ${-L * 0.36}`} />
            <path d={`M${-h * 0.3} ${-L * 0.58} L${h * 0.3} ${-L * 0.63}`} />
          </g>
        </>
      );
    case 'happa':
      return (
        <>
          <path d={`M0 6 L0 ${-L * 0.3}`} fill="none" />
          <path d={`M0 ${-L * 0.24} C${-W} ${-L * 0.4} ${-W * 0.85} ${-L * 0.98} 0 ${-L * 1.04} C${W * 0.85} ${-L * 0.98} ${W} ${-L * 0.4} 0 ${-L * 0.24} Z`} fill={C} />
          <path d={`M0 ${-L * 0.36} L0 ${-L * 0.88}`} fill="none" stroke="#fff" strokeWidth={2.5} opacity={0.55} />
        </>
      );
    case 'honoo':
      return (
        <>
          <path
            className="mon-flame"
            d={`M0 6 C${-W * 0.95} 2 ${-W * 0.85} ${-L * 0.5} ${-W * 0.1} ${-L} C${W * 0.05} ${-L * 0.68} ${W * 0.95} ${-L * 0.6} ${W * 0.7} ${-L * 0.12} C${W * 0.6} 2 ${W * 0.3} 6 0 6 Z`}
            fill={C}
          />
          <path d={`M${W * 0.06} 0 C${-W * 0.36} ${-L * 0.1} ${-W * 0.2} ${-L * 0.4} ${W * 0.04} ${-L * 0.56} C${W * 0.1} ${-L * 0.36} ${W * 0.4} ${-L * 0.3} ${W * 0.06} 0 Z`} fill="#fff" opacity={0.7} {...flat} />
        </>
      );
    case 'toge':
      return <path d={`M${-h * 1.1} 6 L0 ${-L} L${h * 1.1} 6 Z`} fill={D} />;
    case 'hane':
      return (
        <>
          <path d={`M0 6 C${-W * 0.9} ${-L * 0.2} ${-W * 0.7} ${-L * 0.85} 0 ${-L} C${W * 0.7} ${-L * 0.85} ${W * 0.9} ${-L * 0.2} 0 6 Z`} fill={C} />
          <path d={`M0 2 L0 ${-L * 0.82}`} fill="none" stroke="#fff" strokeWidth={2.5} opacity={0.6} />
          <ellipse cx={0} cy={-L * 0.72} rx={W * 0.24} ry={W * 0.3} fill={D} {...flat} />
        </>
      );
    case 'tama': {
      const r = Math.max(6, W * 0.46);
      return (
        <>
          <path d={`M0 6 L0 ${-L + r}`} fill="none" />
          <circle cx={0} cy={-L} r={r} fill={C} />
          <circle cx={-r * 0.3} cy={-L - r * 0.3} r={r * 0.28} fill="#fff" opacity={0.75} {...flat} />
        </>
      );
    }
    case 'hoshi': {
      const r = Math.max(8, W * 0.72);
      return (
        <>
          <path d={`M0 6 L0 ${-L + r}`} fill="none" />
          <polygon points={starPoints(0, -L, r)} fill={C} strokeWidth={4} />
        </>
      );
    }
    case 'sugi': {
      // いっぽんすぎ: 3だんの さんかく ＋ みき
      const w = W * 0.9;
      return (
        <>
          <path d={`M${-w * 0.16} 8 V${-L * 0.2} H${w * 0.16} V8 Z`} fill={D} />
          <path d={`M${-w} ${-L * 0.14} L0 ${-L * 0.56} L${w} ${-L * 0.14} Z`} fill={C} />
          <path d={`M${-w * 0.8} ${-L * 0.4} L0 ${-L * 0.8} L${w * 0.8} ${-L * 0.4} Z`} fill={C} />
          <path d={`M${-w * 0.58} ${-L * 0.66} L0 ${-L * 1.04} L${w * 0.58} ${-L * 0.66} Z`} fill={C} />
          <polygon points={starPoints(0, -L * 1.06, 6)} fill={GOLD} strokeWidth={2.5} />
        </>
      );
    }
    case 'shikaku': {
      const s = Math.max(10, W * 0.78);
      const half = s / 2;
      return (
        <>
          <path d={`M0 6 L0 ${-L + half}`} fill="none" />
          <rect x={-half} y={-L - half} width={s} height={s} rx={s * 0.22} fill={C} />
          <rect x={-half * 0.46} y={-L - half * 0.46} width={s * 0.46} height={s * 0.46} rx={s * 0.1} fill={D} {...flat} />
          <circle cx={-half * 0.36} cy={-L - half * 0.36} r={s * 0.12} fill="#fff" opacity={0.7} {...flat} />
        </>
      );
    }
    case 'rokkaku': {
      const r = Math.max(7, W * 0.56);
      const cy = -L * 0.72;
      const pts = Array.from({ length: 6 }, (_, i) => {
        const a = (i * Math.PI) / 3 - Math.PI / 2;
        return `${(Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r * 1.25).toFixed(1)}`;
      }).join(' ');
      return (
        <>
          <path d={`M0 6 L0 ${cy + r}`} fill="none" />
          <polygon points={pts} fill={C} />
          <polygon points={`0,${(cy - r * 0.85).toFixed(1)} ${(r * 0.55).toFixed(1)},${(cy - r * 0.2).toFixed(1)} 0,${(cy + r * 0.3).toFixed(1)} ${(-r * 0.55).toFixed(1)},${(cy - r * 0.2).toFixed(1)}`} fill="#fff" opacity={0.45} {...flat} />
        </>
      );
    }
    case 'hana': {
      const pr = Math.max(5.5, W * 0.36);
      const cy = -L * 0.84;
      return (
        <>
          <path d={`M0 6 L0 ${cy}`} fill="none" />
          {Array.from({ length: 5 }, (_, i) => {
            const a = (i * 2 * Math.PI) / 5 - Math.PI / 2;
            return <circle key={i} cx={Math.cos(a) * pr * 1.05} cy={cy + Math.sin(a) * pr * 1.05} r={pr * 0.78} fill={C} />;
          })}
          <circle cx={0} cy={cy} r={pr * 0.62} fill={D} />
        </>
      );
    }
    case 'shizuku':
      return (
        <>
          <path d={`M0 ${-L} C${-h * 0.35} ${-L * 0.62} ${-h * 1.05} ${-L * 0.34} ${-h * 1.05} ${-L * 0.14} C${-h * 1.05} ${L * 0.08} ${-h * 0.55} 6 0 6 C${h * 0.55} 6 ${h * 1.05} ${L * 0.08} ${h * 1.05} ${-L * 0.14} C${h * 1.05} ${-L * 0.34} ${h * 0.35} ${-L * 0.62} 0 ${-L} Z`} fill={C} />
          <ellipse cx={-h * 0.35} cy={-L * 0.24} rx={h * 0.2} ry={L * 0.14} transform={`rotate(18 ${-h * 0.35} ${-L * 0.24})`} fill="#fff" opacity={0.65} {...flat} />
        </>
      );
  }
}

/* ───── しっぽ: 原点が ねもと、右（+x）へ のびる ───── */

function TailPart({ kind }: { kind: TailKind }) {
  switch (kind) {
    case 'maru':
      return (
        <>
          <path d="M-4 0 L16 0" fill="none" />
          <circle cx={26} cy={0} r={13} fill={C} />
        </>
      );
    case 'happa':
      return (
        <>
          <path d="M-8 4 C12 -24 46 -20 54 2 C36 18 10 16 -8 4 Z" fill={C} />
          <path d="M2 2 C18 -6 34 -6 46 0" fill="none" stroke="#fff" strokeWidth={2.5} opacity={0.5} />
        </>
      );
    case 'honoo':
      return (
        <>
          <path d="M-8 8 C16 12 38 4 42 -12 C36 0 20 0 2 -8 Z" fill={A} />
          <path className="mon-flame" d="M38 -8 C26 -20 32 -38 44 -52 C46 -36 60 -30 56 -12 C54 -2 44 -2 38 -8 Z" fill={C} />
          <path d="M44 -12 C38 -20 42 -28 46 -34 C48 -26 53 -22 50 -14 Z" fill="#fff" opacity={0.7} {...flat} />
        </>
      );
    case 'hire':
      return (
        <>
          <path d="M-8 0 C8 -6 20 -26 42 -28 C35 -12 35 12 42 28 C20 26 8 6 -8 0 Z" fill={C} />
          <g fill="none" stroke="#fff" strokeWidth={2.5} opacity={0.5}>
            <path d="M10 -4 L30 -16" />
            <path d="M10 4 L30 16" />
          </g>
        </>
      );
    case 'naga':
      return (
        <>
          <path d="M-8 8 C20 18 52 4 48 -22 C46 -36 30 -38 27 -27 C34 -25 36 -12 24 -8 C12 -5 4 -8 -6 -10 Z" fill={A} />
          <circle cx={28} cy={-28} r={8} fill={D} />
        </>
      );
    case 'fusa':
      return (
        <>
          <path d="M-8 4 C8 -28 46 -38 62 -16 C54 8 20 20 -8 4 Z" fill={A} />
          <path d="M62 -16 C54 -28 42 -30 34 -25 C44 -18 46 -8 43 1 C52 -2 59 -8 62 -16 Z" fill={B} strokeWidth={3.5} />
        </>
      );
    case 'ribbon':
      // 体の わきから さがる リボン（くらげの うで）
      return <path d="M-6 -8 C14 -10 30 0 26 16 C24 26 34 30 38 24 L44 34 C34 46 12 38 14 22 C16 10 4 8 -6 8 Z" fill={D} />;
    case 'ashi':
      return (
        <>
          <path d="M-4 -4 C8 6 12 20 8 30 C4 38 14 44 20 38 C24 33 19 26 22 18 C24 10 18 0 6 -8 Z" fill={C} />
          <circle cx={11} cy={22} r={2.8} fill={B} {...flat} />
          <circle cx={13} cy={31} r={2.4} fill={B} {...flat} />
        </>
      );
    case 'kitsune':
      return (
        <>
          <path d="M0 8 C-15 -22 -22 -76 -11 -114 C-5 -130 0 -136 0 -138 C0 -136 5 -130 11 -114 C22 -76 15 -22 0 8 Z" fill={A} />
          <path d="M-12 -100 C-8 -120 -3 -134 0 -138 C3 -134 8 -120 12 -100 C4 -104 -4 -104 -12 -100 Z" fill={C} />
          <path d="M-4 -114 C-2 -124 0 -132 0 -134 C0 -132 2 -124 4 -114 Z" fill={B} {...flat} />
        </>
      );
  }
}

/* ───── みみ: 原点が あたまの ふち。左みみの かたち（右は うらがえす）───── */

function EarPart({ kind }: { kind: EarKind }) {
  switch (kind) {
    case 'hibana':
      return <path d="M0 8 Q-18 -1 -14 -24 L-5 -14 L4 -29 Q16 -7 0 8 Z" fill={C} />;
    case 'kagi':
      return <path d="M-5 6 V-18 H-12 V-31 H12 V-18 H5 V6 Z" fill={C} />;
    case 'tsuki':
      return <path d="M-3 7 C-20 -3 -17 -26 1 -30 C-7 -15 1 -7 14 -10 C10 0 6 5 -3 7 Z" fill={C} />;
    case 'neko':
      return (
        <>
          <path d="M-16 18 L-13 -30 L24 2 Z" fill={A} />
          <path d="M-10 8 L-9 -16 L10 0 Z" fill={D} {...flat} />
        </>
      );
    case 'maru':
      return (
        <>
          <circle cx={-3} cy={-5} r={19} fill={A} />
          <circle cx={-3} cy={-5} r={9} fill={C} {...flat} />
        </>
      );
    case 'usagi':
      return (
        <>
          <ellipse cx={-4} cy={-26} rx={12} ry={32} transform="rotate(-12 -4 -26)" fill={A} />
          <ellipse cx={-4} cy={-26} rx={5} ry={20} transform="rotate(-12 -4 -26)" fill={D} {...flat} />
        </>
      );
    case 'hire':
      return (
        <>
          <path d="M6 -10 C-20 -24 -34 -8 -30 16 C-20 8 -8 8 4 12 Z" fill={C} />
          <path d="M-2 -4 L-22 2" fill="none" strokeWidth={2.5} opacity={0.5} />
        </>
      );
    case 'happa':
      return (
        <>
          <path d="M4 8 C-22 4 -34 -16 -28 -34 C-10 -32 6 -14 4 8 Z" fill={C} />
          <path d="M-2 0 C-10 -8 -18 -18 -22 -26" fill="none" stroke="#fff" strokeWidth={2.5} opacity={0.5} />
        </>
      );
  }
}

/* ───── うで: 原点が かた。右うでの かたち（左は うらがえす）───── */

function ArmPart({ kind }: { kind: ArmKind }) {
  switch (kind) {
    case 'maru':
      return <ellipse cx={2} cy={2} rx={10} ry={14} transform="rotate(-20 2 2)" fill={A} />;
    case 'hasami':
      return (
        <>
          <path d="M-6 4 C0 -4 8 -8 14 -10" fill="none" strokeWidth={13} />
          <path d="M-6 4 C0 -4 8 -8 14 -10" fill="none" stroke={A} strokeWidth={5} />
          <path d="M8 -10 C2 -34 22 -52 40 -42 L28 -30 L46 -26 C42 -8 18 0 8 -10 Z" fill={C} />
          <ellipse cx={18} cy={-30} rx={4} ry={7} transform="rotate(30 18 -30)" fill="#fff" opacity={0.5} {...flat} />
        </>
      );
    case 'hane':
      return (
        <>
          <path d="M-6 -6 C12 -22 34 -16 38 2 C30 2 28 10 20 10 C14 18 0 14 -6 4 Z" fill={C} />
          <g fill="none" strokeWidth={2.5} opacity={0.5}>
            <path d="M8 -4 L24 2" />
            <path d="M4 4 L16 9" />
          </g>
        </>
      );
    case 'none':
      return null;
  }
}

/* ───── おなかの もよう・うかぶ部品 ───── */

function MarkPart({ kind, r }: { kind: MarkKind; r: number }) {
  if (kind === 'uroko') return <path d="M-4-2Q0-5 4-2Q3 2 0 4Q-3 2-4-2Z" fill={C} />;
  if (kind === 'kessho') return <path d="M0-5 L1-2 4-3 3 0 4 3 1 2 0 5-1 2-4 3-3 0-4-3-1-2Z" fill={C} />;
  if (kind === 'ryuseki') return <path d="M0-5 L4-1 2 4-2 4-4-1Z M0-5 V4" fill={C} />;
  if (kind === 'takenoko') return <path d="M-4 3Q-3-1 0-5Q2-3 4 3ZM-2 0l4 1" fill={C} />;
  if (kind === 'shinju') return <><circle r={r} fill={C} /><circle cx={-1} cy={-1} r={1} fill="#fff" {...flat} /></>;
  if (kind === 'kasagata') return <path d="M-4 0Q0-7 4 0Q2 1 1 1v3h-2V1q-2 0-3-1Z" fill={C} />;
  if (kind === 'hoshi') return <polygon points={starPoints(0, 0, r * 1.25)} fill={C} strokeWidth={Math.min(3, r * 0.5)} />;
  if (kind === 'shikaku') {
    return (
      <>
        <rect x={-r} y={-r} width={r * 2} height={r * 2} rx={r * 0.28} fill={C} strokeWidth={Math.min(3.5, r * 0.5)} />
        <circle cx={-r * 0.32} cy={-r * 0.32} r={r * 0.26} fill="#fff" opacity={0.65} {...flat} />
      </>
    );
  }
  if (kind === 'rokkaku') {
    const hr = r * 1.15;
    const pts = Array.from({ length: 6 }, (_, i) => {
      const a = (i * Math.PI) / 3 - Math.PI / 6;
      return `${(Math.cos(a) * hr).toFixed(1)},${(Math.sin(a) * hr).toFixed(1)}`;
    }).join(' ');
    return (
      <>
        <polygon points={pts} fill={C} strokeWidth={Math.min(3.2, r * 0.48)} />
        <circle cx={-r * 0.25} cy={-r * 0.25} r={r * 0.25} fill="#fff" opacity={0.55} {...flat} />
      </>
    );
  }
  if (kind === 'hana') {
    const pr = r * 0.62;
    return (
      <>
        {Array.from({ length: 5 }, (_, i) => {
          const a = (i * 2 * Math.PI) / 5 - Math.PI / 2;
          return <circle key={i} cx={Math.cos(a) * pr * 1.1} cy={Math.sin(a) * pr * 1.1} r={pr * 0.72} fill={C} strokeWidth={Math.min(2.5, r * 0.38)} />;
        })}
        <circle cx={0} cy={0} r={pr * 0.55} fill={D} strokeWidth={Math.min(2, r * 0.3)} />
      </>
    );
  }
  if (kind === 'awa') {
    return (
      <>
        <circle cx={0} cy={0} r={r} fill="#fff" fillOpacity={0.75} stroke={C} strokeWidth={Math.min(3.2, r * 0.45)} />
        <circle cx={-r * 0.3} cy={-r * 0.3} r={r * 0.28} fill="#fff" {...flat} />
      </>
    );
  }
  return (
    <>
      <circle cx={0} cy={0} r={r} fill={C} strokeWidth={Math.min(3.5, r * 0.5)} />
      <circle cx={-r * 0.3} cy={-r * 0.3} r={r * 0.3} fill="#fff" opacity={0.6} {...flat} />
    </>
  );
}

function OrbitPart({ kind, r }: { kind: OrbitKind; r: number }) {
  switch (kind) {
    case 'awa':
      return (
        <>
          <circle cx={0} cy={0} r={r} fill="#fff" fillOpacity={0.8} stroke={C} strokeWidth={3.5} />
          <circle cx={-r * 0.32} cy={-r * 0.32} r={r * 0.26} fill="#fff" {...flat} />
        </>
      );
    case 'hoshi':
      return <polygon points={starPoints(0, 0, r * 1.2)} fill={C} strokeWidth={Math.min(4, r * 0.4)} />;
    case 'hinoko':
      return (
        <>
          <path className="mon-flame" d={`M0 ${r} C${-r * 1.1} ${r * 0.8} ${-r} ${-r * 0.3} ${-r * 0.1} ${-r * 1.5} C${r * 0.1} ${-r * 0.7} ${r * 1.1} ${-r * 0.5} ${r * 0.9} ${r * 0.3} C${r * 0.8} ${r * 0.8} ${r * 0.4} ${r} 0 ${r} Z`} fill={C} strokeWidth={3} />
          <circle cx={0} cy={r * 0.2} r={r * 0.32} fill="#fff" opacity={0.75} {...flat} />
        </>
      );
    case 'shikaku':
      return (
        <>
          <rect x={-r} y={-r} width={r * 2} height={r * 2} rx={r * 0.3} fill={C} strokeWidth={3} />
          <circle cx={-r * 0.3} cy={-r * 0.3} r={r * 0.26} fill="#fff" opacity={0.7} {...flat} />
        </>
      );
    case 'rokkaku': {
      const hr = r * 1.2;
      const pts = Array.from({ length: 6 }, (_, i) => {
        const a = (i * Math.PI) / 3 - Math.PI / 2;
        return `${(Math.cos(a) * hr).toFixed(1)},${(Math.sin(a) * hr).toFixed(1)}`;
      }).join(' ');
      return (
        <>
          <polygon points={pts} fill={C} strokeWidth={3} />
          <circle cx={-r * 0.25} cy={-r * 0.25} r={r * 0.25} fill="#fff" opacity={0.65} {...flat} />
        </>
      );
    }
    case 'hanabira':
      return (
        <>
          <path d={`M0 ${-r * 1.25} C${r * 0.95} ${-r * 0.5} ${r * 0.85} ${r * 0.9} 0 ${r * 1.15} C${-r * 0.85} ${r * 0.9} ${-r * 0.95} ${-r * 0.5} 0 ${-r * 1.25} Z`} fill={C} strokeWidth={3} />
          <ellipse cx={0} cy={r * 0.15} rx={r * 0.34} ry={r * 0.48} fill={D} opacity={0.75} {...flat} />
        </>
      );
    case 'magatama':
      return (
        <>
          <path className="mon-flame" d={`M0 ${-r * 1.3} C${r * 1.05} ${-r * 1.1} ${r * 1.15} ${r * 0.4} ${r * 0.15} ${r * 1.2} C${-r * 0.35} ${r * 1.4} ${-r * 0.75} ${r * 0.95} ${-r * 0.35} ${r * 0.5} C${r * 0.05} ${r * 0.15} ${-r * 0.95} ${-r * 0.1} ${-r * 0.85} ${-r * 0.7} C${-r * 0.75} ${-r * 1.15} ${-r * 0.35} ${-r * 1.3} 0 ${-r * 1.3} Z`} fill={C} strokeWidth={3} />
          <circle cx={r * 0.18} cy={-r * 0.38} r={r * 0.28} fill="#fff" opacity={0.75} {...flat} />
        </>
      );
  }
}

/* ───── たてがみ（あたまの うしろ）: 原点が あたまの ふち、外（−y）へ のびる ───── */

function ManePart({ kind, rx, ry }: { kind: ManeKind; rx: number; ry: number }) {
  switch (kind) {
    case 'hanabira':
      return <ellipse cx={0} cy={-ry * 0.6} rx={rx} ry={ry} fill={C} />;
    case 'honoo':
      return (
        <path
          className="mon-flame"
          d={`M${-rx} 4 C${-rx * 1.2} ${-ry * 0.7} ${-rx * 0.3} ${-ry * 1.1} 0 ${-ry * 1.6} C${rx * 0.3} ${-ry * 1.1} ${rx * 1.2} ${-ry * 0.7} ${rx} 4 Z`}
          fill={C}
        />
      );
    case 'clover':
      // ハートの かたちの はっぱ（みつば）
      return (
        <>
          <path
            d={`M0 6 C${-rx * 1.5} ${-ry * 0.3} ${-rx * 1.4} ${-ry * 1.5} ${-rx * 0.5} ${-ry * 1.5} C${-rx * 0.2} ${-ry * 1.5} 0 ${-ry * 1.3} 0 ${-ry * 1.1} C0 ${-ry * 1.3} ${rx * 0.2} ${-ry * 1.5} ${rx * 0.5} ${-ry * 1.5} C${rx * 1.4} ${-ry * 1.5} ${rx * 1.5} ${-ry * 0.3} 0 6 Z`}
            fill={C}
          />
          <path d={`M0 0 L0 ${-ry * 0.95}`} fill="none" stroke="#fff" strokeWidth={2.5} opacity={0.5} />
        </>
      );
    case 'hachinosu': {
      const hr = Math.max(10, rx * 1.15);
      const cy = -ry * 0.72;
      const pts = (scale: number) =>
        Array.from({ length: 6 }, (_, i) => {
          const a = (i * Math.PI) / 3 - Math.PI / 6;
          return `${(Math.cos(a) * hr * scale).toFixed(1)},${(cy + Math.sin(a) * hr * scale).toFixed(1)}`;
        }).join(' ');
      return (
        <>
          <polygon points={pts(1)} fill={C} />
          <polygon points={pts(0.55)} fill={D} {...flat} />
        </>
      );
    }
  }
}

/* ───── ★3 の 目玉パーツ ───── */

function Sparkle({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <path
      d={`M${x} ${y - r} L${x + r * 0.26} ${y - r * 0.26} L${x + r} ${y} L${x + r * 0.26} ${y + r * 0.26} L${x} ${y + r} L${x - r * 0.26} ${y + r * 0.26} L${x - r} ${y} L${x - r * 0.26} ${y - r * 0.26} Z`}
      fill="#fff7ae"
      strokeWidth={2.5}
    />
  );
}

function ExtraBack({ kind, a }: { kind: ExtraKind; a: BodyAnchors }) {
  if (kind !== 'tsubasa') return null;
  const wing = (
    <>
      <path d="M-6 8 C10 -44 54 -58 76 -34 C64 -32 60 -22 64 -12 C52 -14 46 -4 50 6 C36 4 30 14 30 24 C16 24 0 20 -6 8 Z" fill={B} />
      <g fill="none" strokeWidth={2.5} opacity={0.45}>
        <path d="M6 2 C22 -22 44 -34 62 -32" />
        <path d="M8 10 C22 -4 36 -10 50 -10" />
      </g>
    </>
  );
  const [lx, ly] = a.arms[0];
  const [rx, ry] = a.arms[1];
  const widthScale = Math.min(1, (VIEW_MAX - 3 - Math.max(rx - 8, 192 - lx)) / 76);
  return (
    <>
      <g transform={`translate(${rx - 8} ${ry - 18}) scale(${widthScale} 1)`}>{wing}</g>
      <g transform={`translate(${lx + 8} ${ly - 18}) scale(${-widthScale} 1)`}>{wing}</g>
    </>
  );
}

function ExtraFront({ kind, a }: { kind: ExtraKind; a: BodyAnchors }) {
  const top = a.head.cy - a.head.ry;
  switch (kind) {
    case 'wa':
      return (
        <g fill="none">
          <ellipse cx={a.head.cx} cy={top - 14} rx={26} ry={7} strokeWidth={10} />
          <ellipse cx={a.head.cx} cy={top - 14} rx={26} ry={7} stroke={GOLD} strokeWidth={5} />
        </g>
      );
    case 'kirakira':
      return (
        <g className="mon-flame">
          <Sparkle x={24} y={58} r={11} />
          <Sparkle x={178} y={76} r={9} />
          <Sparkle x={166} y={28} r={7} />
        </g>
      );
    case 'hige': {
      const { x1, x2, y } = a.cheeks;
      return (
        <g fill="none" stroke={C} strokeWidth={4.5}>
          <path d={`M${x1 + 4} ${y - 4} C${x1 - 16} ${y - 8} ${x1 - 26} ${y + 6} ${x1 - 28} ${y + 20}`} />
          <path d={`M${x2 - 4} ${y - 4} C${x2 + 16} ${y - 8} ${x2 + 26} ${y + 6} ${x2 + 28} ${y + 20}`} />
        </g>
      );
    }
    case 'kanmuri':
      return (
        <g transform={`translate(${a.head.cx} ${top + 6})`}>
          <path d="M-20 0 L-24 -24 L-10 -12 L0 -30 L10 -12 L24 -24 L20 0 Z" fill={GOLD} />
          <circle cx={0} cy={-10} r={4} fill="#ff6f91" strokeWidth={2.5} />
        </g>
      );
    case 'tsubasa':
      return null;
  }
}

/* ───── くみたて ───── */

/** A bar of ten and up to nine separate pieces share a fixed, bounded badge. */
export function TenAndOnes({ count, kind }: { count: number; kind: BundleKind }) {
  return (
    <g strokeWidth={1.4} aria-hidden="true">
      <rect x={-34} y={-11} width={18} height={22} rx={3} fill={C} />
      <path d="M-25 -10 V10 M-34 -6 H-16 M-34 -2 H-16 M-34 2 H-16 M-34 6 H-16" fill="none" opacity={0.65} strokeWidth={1} />
      {Array.from({ length: count - 10 }, (_, i) => (
        <g key={i} transform={`translate(${-6 + (i % 5) * 9} ${i < 5 ? -5 : 5})`}>
          <MarkPart kind={kind} r={3.4} />
        </g>
      ))}
    </g>
  );
}

function Pattern({ kind, a }: { kind: PatternKind; a: BodyAnchors }) {
  const { cx, cy, rx } = a.belly;
  return (
    <g transform={`translate(${cx} ${cy + 13}) scale(${Math.min(1, rx / 36)})`} stroke={D} strokeWidth={2.5} fill="none">
      {kind === 'suji' && <path d="M-26 2 L-18 -3 M-9 2 L-1 -3 M8 2 L16 -3" />}
      {kind === 'uroko' && <path d="M-26 0 Q-20 8 -14 0 Q-8 8 -2 0 Q4 8 10 0 Q16 8 22 0" />}
      {kind === 'shizuku' && <path d="M-19 -4 Q-28 6 -19 6 Q-10 6 -19 -4 Z M12 -4 Q3 6 12 6 Q21 6 12 -4 Z" />}
      {kind === 'wa' && <><circle cx={-15} r={4} /><circle cx={0} r={4} /><circle cx={15} r={4} /></>}
    </g>
  );
}

function Assembled({ spec }: { spec: MonSpec }) {
  const a = BODIES[spec.body];
  const m = spec.motif;
  // リボンは うでの 場所から さがるので、うでは かかない
  const arms: ArmKind = m.on === 'arms' ? m.kind : m.on === 'tail' && m.kind === 'ribbon' ? 'none' : (spec.arms ?? a.defaultArms);
  const face: FaceKind = spec.face ?? (spec.body === 'tori' ? 'kuchibashi' : 'niko');
  const extras = spec.extras ?? [];
  const tails = m.on === 'tail' ? tailLayout(spec.body, m.kind, m.count) : spec.tail ? tailLayout(spec.body, spec.tail, 1) : [];
  const tailKind = m.on === 'tail' ? m.kind : spec.tail;
  // きのこの もようは かさの 上（からだの 手前）。ほかは おなかの 上
  return (
    <>
      {m.on === 'orbit' &&
        orbitLayout(spec.body, m.count).map((p, i) => (
          <g key={`o${i}`} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`}>
            <OrbitPart kind={m.kind} r={p.r} />
          </g>
        ))}
      {extras.map((e) => (
        <ExtraBack key={`b-${e}`} kind={e} a={a} />
      ))}
      {tailKind &&
        tails.map((t, i) => (
          <g key={`t${i}`} transform={`translate(${t.x} ${t.y}) rotate(${t.rot.toFixed(1)}) scale(${t.flip ? -t.scale : t.scale} ${t.scale})`}>
            <TailPart kind={tailKind} />
          </g>
        ))}
      {m.on === 'mane' &&
        maneLayout(spec.body, m.count).map((p, i) => (
          <g key={`m${i}`} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${p.rot.toFixed(1)})`}>
            <ManePart kind={m.kind} rx={p.rx} ry={p.ry} />
          </g>
        ))}
      {spec.ears && (
        <>
          <g transform={`translate(${a.ears[0][0]} ${a.ears[0][1]})`}>
            <EarPart kind={spec.ears} />
          </g>
          <g transform={`translate(${a.ears[1][0]} ${a.ears[1][1]}) scale(-1 1)`}>
            <EarPart kind={spec.ears} />
          </g>
        </>
      )}
      {m.on === 'crest' &&
        crestLayout(spec.body, m.kind, m.count).map((p, i) => (
          <g key={`c${i}`} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${p.rot.toFixed(1)})`}>
            <CrestPart kind={m.kind} len={p.len} wid={p.wid} />
          </g>
        ))}
      <Body kind={spec.body} />
      {spec.pattern && <Pattern kind={spec.pattern} a={a} />}
      {m.on === 'bundle' && (
        <g transform={`translate(${a.belly.cx} ${a.belly.cy - 3}) scale(${Math.min(1, a.belly.rx / 38)})`}>
          <TenAndOnes count={m.count} kind={m.kind} />
        </g>
      )}
      {m.on === 'belly' &&
        bellyLayout(spec.body, m.count).map((p, i) => (
          <g key={`s${i}`} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`}>
            <MarkPart kind={m.kind} r={p.r} />
          </g>
        ))}
      {arms !== 'none' && (
        <>
          <g transform={`translate(${a.arms[1][0]} ${a.arms[1][1]})`}>
            <ArmPart kind={arms} />
          </g>
          <g transform={`translate(${a.arms[0][0]} ${a.arms[0][1]}) scale(-1 1)`}>
            <ArmPart kind={arms} />
          </g>
        </>
      )}
      <Face a={a} kind={face} oneEye={m.on === 'eye'} />
      {extras.map((e) => (
        <ExtraFront key={`f-${e}`} kind={e} a={a} />
      ))}
    </>
  );
}

/** 設計図から かけモンを 1ぴき くみたてる（ふたごは 小さな 2ひきを ならべる）。 */
export function BuiltMon({ spec }: { spec: MonSpec }) {
  if (spec.motif.on === 'twin') {
    return (
      <g {...line}>
        <g transform="translate(-22 36) scale(0.82)">
          <Assembled spec={spec} />
        </g>
        <g transform="translate(222 36) scale(-0.82 0.82)">
          <Assembled spec={spec} />
        </g>
      </g>
    );
  }
  return (
    <g {...line}>
      <Assembled spec={spec} />
    </g>
  );
}

/* ───── ぬし（240×240 の 大きな土台。おなかに 9この ほうせき）───── */

const GEM_X = [94, 120, 146];
const GEM_Y = [156, 178, 200];

function BossCrown({ crown }: { crown: BossSpec['crown'] }) {
  const n = crown.count;
  if (crown.kind === 'ten' || crown.kind === 'hoshi' || crown.kind === 'shikaku' ||
      crown.kind === 'takenoko' || crown.kind === 'shinju' || crown.kind === 'kasagata' ||
      crown.kind === 'uroko' || crown.kind === 'kessho' || crown.kind === 'ryuseki') {
    return <g transform="translate(120 57) scale(1.45)"><rect x={-41} y={-15} width={82} height={30} rx={11} fill={B} strokeWidth={3} /><TenAndOnes count={n} kind={crown.kind} /></g>;
  }
  // かんむりの 土台（きんの わ）の 上に、だんの 数だけ かざりを ならべる
  const span = n <= 1 ? 0 : n <= 3 ? 28 * (n - 1) + 6 : Math.min(88, 14 * (n - 1));
  const xs = Array.from({ length: n }, (_, i) => 120 + (n <= 1 ? 0 : -span / 2 + (span * i) / (n - 1)));
  const arc = (x: number) => 62 + Math.abs(x - 120) * 0.16;
  const size = n <= 1 ? 1.15 : n === 2 ? 1 : n === 3 ? 0.8 : n <= 5 ? 0.62 : 0.5;
  const piece = (kind: BossSpec['crown']['kind']): ReactNode => {
    switch (kind) {
      case 'sugi':
        return (
          <>
            <path d="M-4 4 V-8 H4 V4 Z" fill="#b9793f" />
            <path d="M-22 -6 L0 -28 L22 -6 Z" fill={C} />
            <path d="M-17 -20 L0 -40 L17 -20 Z" fill={C} />
            <path d="M-12 -33 L0 -52 L12 -33 Z" fill={C} />
            <polygon points={starPoints(0, -54, 6)} fill={GOLD} strokeWidth={2.5} />
          </>
        );
      case 'shizuku':
        return (
          <>
            <path d="M0 -44 C-6 -30 -18 -22 -18 -10 C-18 0 -10 6 0 6 C10 6 18 0 18 -10 C18 -22 6 -30 0 -44 Z" fill={C} />
            <ellipse cx={-6} cy={-10} rx={3.5} ry={7} transform="rotate(20 -6 -10)" fill="#fff" opacity={0.7} {...flat} />
          </>
        );
      case 'honoo':
        return (
          <>
            <path className="mon-flame" d="M0 6 C-16 4 -15 -18 -2 -40 C0 -26 16 -22 12 -6 C10 2 6 6 0 6 Z" fill={C} />
            <path d="M1 2 C-6 0 -4 -12 1 -20 C2 -12 7 -10 6 -3 Z" fill="#fff" opacity={0.7} {...flat} />
          </>
        );
      case 'happa':
        return (
          <>
            <path d="M0 8 C-26 0 -24 -34 -8 -36 C-3 -36 0 -32 0 -28 C0 -32 3 -36 8 -36 C24 -34 26 0 0 8 Z" fill={C} />
            <path d="M0 2 L0 -24" fill="none" stroke="#fff" strokeWidth={2.5} opacity={0.5} />
          </>
        );
      case 'yotsuba':
        return (
          <>
            <path d="M0 6 L0 -12" fill="none" />
            <circle cx={-9} cy={-26} r={9} fill={C} />
            <circle cx={9} cy={-26} r={9} fill={C} />
            <circle cx={-9} cy={-12} r={9} fill={C} />
            <circle cx={9} cy={-12} r={9} fill={C} />
            <circle cx={0} cy={-19} r={5.5} fill={D} {...flat} />
          </>
        );
      case 'rokkaku':
        return (
          <>
            <polygon points="0,-46 14,-30 14,-4 0,6 -14,-4 -14,-30" fill={C} />
            <polygon points="0,-40 8,-28 0,-8 -8,-28" fill="#fff" opacity={0.45} {...flat} />
          </>
        );
      case 'hana':
        return (
          <>
            <path d="M0 6 L0 -20" fill="none" />
            {Array.from({ length: 5 }, (_, i) => {
              const a = (i * 2 * Math.PI) / 5 - Math.PI / 2;
              return <circle key={i} cx={Math.cos(a) * 12} cy={-24 + Math.sin(a) * 12} r={8.5} fill={C} />;
            })}
            <circle cx={0} cy={-24} r={6.5} fill={D} />
          </>
        );
      case 'awa':
        return (
          <>
            <circle cx={0} cy={-18} r={16} fill="#fff" fillOpacity={0.85} stroke={C} />
            <circle cx={-5} cy={-23} r={5} fill="#fff" {...flat} />
            <circle cx={4} cy={-13} r={4} fill={D} opacity={0.7} {...flat} />
          </>
        );
      case 'kitsune':
        return (
          <>
            <path className="mon-flame" d="M0 6 C-16 0 -18 -24 0 -46 C18 -24 16 0 0 6 Z" fill={C} />
            <path d="M0 -4 C-6 -10 -6 -24 0 -32 C6 -24 6 -10 0 -4 Z" fill="#fff" opacity={0.7} {...flat} />
          </>
        );
    }
  };
  return (
    <>
      {xs.map((x, i) => (
        <g key={i} transform={`translate(${x.toFixed(1)} ${arc(x).toFixed(1)}) rotate(${((x - 120) * 0.7).toFixed(1)}) scale(${size})`} strokeWidth={4 / size}>
          {piece(crown.kind)}
        </g>
      ))}
      <path d="M84 80 C92 62 148 62 156 80 C140 74 100 74 84 80 Z" fill={GOLD} />
    </>
  );
}

function BossHorns({ kind }: { kind: BossSpec['horns'] }) {
  switch (kind) {
    case 'tsuno':
      return (
        <>
          <path d="M70 86 C50 72 44 48 52 28 C62 48 78 58 92 72 Z" fill={C} />
          <path d="M170 86 C190 72 196 48 188 28 C178 48 162 58 148 72 Z" fill={C} />
        </>
      );
    case 'hire':
      return (
        <>
          <path d="M62 96 C34 84 20 100 26 126 C38 114 50 114 60 120 Z" fill={C} />
          <path d="M178 96 C206 84 220 100 214 126 C202 114 190 114 180 120 Z" fill={C} />
        </>
      );
    case 'iwa':
      return (
        <>
          <path d="M66 92 L44 56 L64 62 L70 40 L92 74 Z" fill={D} />
          <path d="M174 92 L196 56 L176 62 L170 40 L148 74 Z" fill={D} />
        </>
      );
    case 'eda':
      return (
        <g fill="none" strokeWidth={13}>
          <path d="M76 84 C64 70 60 56 62 40 M66 62 L48 54" />
          <path d="M164 84 C176 70 180 56 178 40 M174 62 L192 54" />
          <path d="M76 84 C64 70 60 56 62 40 M66 62 L48 54" stroke="#b9793f" strokeWidth={5} />
          <path d="M164 84 C176 70 180 56 178 40 M174 62 L192 54" stroke="#b9793f" strokeWidth={5} />
        </g>
      );
    case 'crystal':
      return (
        <>
          <polygon points="74,84 44,54 52,32 78,44 92,72" fill={C} />
          <polygon points="166,84 196,54 188,32 162,44 148,72" fill={C} />
          <polygon points="56,42 72,50 82,70 64,62" fill={D} {...flat} />
          <polygon points="184,42 168,50 158,70 176,62" fill={D} {...flat} />
        </>
      );
    case 'hanabira':
      return (
        <>
          <ellipse cx={58} cy={80} rx={24} ry={16} transform="rotate(-24 58 80)" fill={C} />
          <ellipse cx={182} cy={80} rx={24} ry={16} transform="rotate(24 182 80)" fill={C} />
          <circle cx={58} cy={80} r={8} fill={D} />
          <circle cx={182} cy={80} r={8} fill={D} />
        </>
      );
    case 'sango':
      return (
        <>
          <path d="M68 90 C44 82 32 58 40 34 C48 48 56 54 62 54 C60 40 66 28 74 24 C76 42 82 60 92 74 Z" fill={C} />
          <path d="M172 90 C196 82 208 58 200 34 C192 48 184 54 178 54 C180 40 174 28 166 24 C164 42 158 60 148 74 Z" fill={C} />
        </>
      );
    case 'kitsune':
      return (
        <>
          <path d="M58 92 L40 24 L94 64 Z" fill={A} />
          <path d="M182 92 L200 24 L146 64 Z" fill={A} />
          <path d="M62 80 L51 40 L82 62 Z" fill={D} {...flat} />
          <path d="M178 80 L189 40 L158 62 Z" fill={D} {...flat} />
        </>
      );
    case 'none':
      return (
        <>
          <circle cx={62} cy={92} r={20} fill={A} />
          <circle cx={178} cy={92} r={20} fill={A} />
          <circle cx={62} cy={92} r={9} fill={C} {...flat} />
          <circle cx={178} cy={92} r={9} fill={C} {...flat} />
        </>
      );
  }
}

function BossTail({ kind }: { kind: BossSpec['tail'] }) {
  switch (kind) {
    case 'take':
      return (
        <>
          <path d="M186 191Q220 192 224 162L218 137 208 144 213 163Q211 178 190 177Z" fill={A} />
          <path d="M221 154Q218 134 233 120Q237 144 221 154ZM218 160Q199 149 200 132Q219 137 218 160Z" fill={C} />
        </>
      );
    case 'kai':
      return (
        <>
          <path d="M187 193Q219 198 224 173L217 161Q210 181 189 178Z" fill={A} />
          <path d="M214 175Q193 163 202 151Q203 141 213 145Q220 135 226 146Q238 145 235 158Q236 168 214 175Z" fill={C} />
          <path d="M215 173 208 153m7 20 6-23m-6 23 15-16" fill="none" strokeWidth={2.5} />
        </>
      );
    case 'kinoko':
      return (
        <>
          <path d="M187 193Q220 198 227 168L216 160Q213 180 189 178Z" fill={B} />
          <path d="M199 160Q200 138 218 138T237 160Q218 170 199 160Z" fill={C} />
          <circle cx={218} cy={147} r={3.5} fill={B} {...flat} />
        </>
      );
    case 'happa':
      return (
        <>
          <path d="M186 190 C206 196 222 186 224 170 C216 178 206 178 198 170 Z" fill={A} />
          <path d="M218 172 C214 146 232 134 240 138 C246 156 236 170 218 172 Z" fill={C} />
        </>
      );
    case 'hire':
      return (
        <>
          <path d="M186 190 C206 198 222 188 222 170 C214 178 206 178 198 170 Z" fill={A} />
          <path d="M218 174 C218 156 226 142 240 136 C238 150 240 160 246 172 C236 176 226 176 218 174 Z" fill={C} />
          <path d="M218 176 C222 190 232 198 244 198 C240 190 240 182 244 174 Z" fill={C} />
        </>
      );
    case 'honoo':
      return (
        <>
          <path d="M186 190 C214 196 232 178 228 154 C222 166 210 170 198 166 Z" fill={A} />
          <path className="mon-flame" d="M226 158 C212 144 220 122 232 106 C236 124 250 132 245 152 C242 162 232 164 226 158 Z" fill={C} />
          <path d="M232 152 C226 144 230 134 234 128 C236 138 242 142 239 150 Z" fill="#fff" opacity={0.7} {...flat} />
        </>
      );
    case 'mitsuba':
      return (
        <>
          <path d="M186 190 C206 196 222 186 222 168 C214 176 206 176 198 170 Z" fill={A} />
          <g fill={C} strokeWidth={4}>
            <circle cx={214} cy={150} r={11} />
            <circle cx={232} cy={158} r={11} />
            <circle cx={226} cy={138} r={11} />
          </g>
        </>
      );
    case 'yotsuba':
      return (
        <>
          <path d="M186 190 C206 196 222 186 222 168 C214 176 206 176 198 170 Z" fill={A} />
          <g fill={C} strokeWidth={3.5}>
            <circle cx={216} cy={146} r={9} />
            <circle cx={232} cy={146} r={9} />
            <circle cx={216} cy={162} r={9} />
            <circle cx={232} cy={162} r={9} />
          </g>
          <circle cx={224} cy={154} r={5} fill={D} {...flat} />
        </>
      );
    case 'rokkaku':
      return (
        <>
          <path d="M186 190 C206 196 222 184 224 166 C214 174 206 174 198 168 Z" fill={A} />
          <polygon points="224,132 238,144 238,162 224,174 210,162 210,144" fill={C} />
          <polygon points="224,142 231,148 231,158 224,164 217,158 217,148" fill={D} {...flat} />
        </>
      );
    case 'hana':
      return (
        <>
          <path d="M186 190 C206 196 222 186 222 168 C214 176 206 176 198 170 Z" fill={A} />
          {Array.from({ length: 5 }, (_, i) => {
            const a = (i * 2 * Math.PI) / 5 - Math.PI / 2;
            return <circle key={i} cx={224 + Math.cos(a) * 14} cy={150 + Math.sin(a) * 14} r={9} fill={C} strokeWidth={3.5} />;
          })}
          <circle cx={224} cy={150} r={7} fill={D} strokeWidth={3} />
        </>
      );
    case 'ashi':
      return (
        <>
          <path d="M184 188 C212 198 238 184 238 158 C238 142 224 136 218 144 C224 150 222 164 210 168 C202 170 194 168 188 166 Z" fill={A} />
          <path d="M188 202 C214 212 234 206 236 190 C226 194 214 192 200 186 Z" fill={C} />
          <circle cx={216} cy={176} r={3.5} fill={B} {...flat} />
          <circle cx={228} cy={168} r={3} fill={B} {...flat} />
        </>
      );
    case 'kyubi':
      return (
        <>
          {[-42, -16, 10, 36].map((deg, i) => (
            <g key={i} transform={`translate(188 178) rotate(${deg})`}>
              <path d="M0 6 C-12 -14 -14 -48 0 -72 C14 -48 12 -14 0 6 Z" fill={A} />
              <path d="M-8 -52 C-5 -62 0 -70 0 -72 C0 -70 5 -62 8 -52 Z" fill={C} />
            </g>
          ))}
        </>
      );
  }
}

/** ぬし 1ぴき。gems: 光っている ほうせきの数（0〜9）または 1こずつの on/off。 */
export function BuiltBoss({ spec, gems = 9 }: { spec: BossSpec; gems?: number | boolean[] }) {
  const lit = (i: number) => (Array.isArray(gems) ? !!gems[i] : i < gems);
  return (
    <g {...line} strokeWidth={5.5}>
      <BossTail kind={spec.tail} />
      <BossHorns kind={spec.horns} />
      {/* あし */}
      <ellipse cx={84} cy={222} rx={27} ry={12} fill={A} />
      <ellipse cx={156} cy={222} rx={27} ry={12} fill={A} />
      {/* からだ */}
      <path d="M40 150 C40 96 74 68 120 68 C166 68 200 96 200 150 C200 200 170 224 120 224 C70 224 40 200 40 150 Z" fill={A} />
      {/* うで */}
      <ellipse cx={36} cy={152} rx={19} ry={28} transform="rotate(14 36 152)" fill={A} />
      <ellipse cx={204} cy={152} rx={19} ry={28} transform="rotate(-14 204 152)" fill={A} />
      {/* おなか＋ほうせき9こ */}
      <ellipse cx={120} cy={178} rx={55} ry={40} fill={B} />
      {GEM_Y.map((gy, row) =>
        GEM_X.map((gx, col) => {
          const i = row * 3 + col;
          const on = lit(i);
          return (
            <g key={i} className={on ? 'gem gem-on' : 'gem'}>
              <path d={`M${gx} ${gy - 10} L${gx + 9} ${gy} L${gx} ${gy + 10} L${gx - 9} ${gy} Z`} fill={on ? GEM_COLORS[i] : '#b9b0c9'} strokeWidth={3} opacity={on ? 1 : 0.75} />
              {on && <path d={`M${gx - 3.5} ${gy - 1} L${gx} ${gy - 5.5}`} stroke="#fff" strokeWidth={2.5} fill="none" />}
            </g>
          );
        }),
      )}
      <BossCrown crown={spec.crown} />
      {/* かお */}
      <Shine x={66} y={104} rx={8} ry={15} />
      <Eyes x1={92} x2={148} y={106} r={13} brave />
      <path d="M96 124 Q120 142 144 124 Z" fill="#b8324f" strokeWidth={4} />
      <g fill="#fff" strokeWidth={2.5}>
        <path d="M102 125.5 L106 134 L111 127.5 Z" />
        <path d="M138 125.5 L134 134 L129 127.5 Z" />
      </g>
      <Blush x1={70} x2={170} y={124} r={9} />
    </g>
  );
}
