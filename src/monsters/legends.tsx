import type { ReactNode } from 'react';
import { A, B, Blush, C, CatMouth, D, Eyes, flat, line, O, Shine, Smile, starPoints } from './art';

/**
 * ★4 でんせつの かけモン 5ひきの 手がきSVG（viewBox 240: ぬしと 同じ 大きさ）。
 * ★3 どうしの がったいで しか 会えない。色は CSS 変数（--a --b --c --d --o）なので 色ちがいも そのまま。
 * どの子も むねに「×」の しるし（かけざんの しるし）を もっている。
 */

const W = 240;
const stroke = { ...line, strokeWidth: 5.5 } as const;

/** 左右 たいしょうの パーツ（そのまま ＋ 左右はんてん）。 */
function Mirror({ children }: { children: ReactNode }) {
  return (
    <>
      <g>{children}</g>
      <g transform={`translate(${W} 0) scale(-1 1)`}>{children}</g>
    </>
  );
}

/** でんせつの しるし「×」。 */
function Cross({ x, y, r, fill = C, w = 7 }: { x: number; y: number; r: number; fill?: string; w?: number }) {
  const d = `M${x - r} ${y - r} L${x + r} ${y + r} M${x + r} ${y - r} L${x - r} ${y + r}`;
  return (
    <g fill="none" strokeLinecap="round">
      <path d={d} stroke={O} strokeWidth={w + 5.5} />
      <path d={d} stroke={fill} strokeWidth={w} />
      <path d={`M${x - r} ${y - r} L${x - r * 0.3} ${y - r * 0.3}`} stroke="#fff" strokeWidth={w * 0.36} opacity={0.75} />
    </g>
  );
}

/** 4つの とがりの きらめき。 */
function Twinkle({ x, y, r, fill = '#fff' }: { x: number; y: number; r: number; fill?: string }) {
  const k = r * 0.26;
  return (
    <path
      d={`M${x} ${y - r} L${x + k} ${y - k} L${x + r} ${y} L${x + k} ${y + k} L${x} ${y + r} L${x - k} ${y + k} L${x - r} ${y} L${x - k} ${y - k} Z`}
      fill={fill}
      stroke={O}
      strokeWidth={2.2}
      strokeLinejoin="round"
    />
  );
}

/** きば（2本）。 */
function Fangs({ x, y, gap = 9 }: { x: number; y: number; gap?: number }) {
  return (
    <g fill="#fff" stroke={O} strokeWidth={2.2} strokeLinejoin="round">
      <path d={`M${x - gap - 3.5} ${y} L${x - gap} ${y + 8} L${x - gap + 3.5} ${y + 1} Z`} />
      <path d={`M${x + gap - 3.5} ${y + 1} L${x + gap} ${y + 8} L${x + gap + 3.5} ${y} Z`} />
    </g>
  );
}

/* ───────── ほのお: グレンオー（ほのおの つばさの りゅうおう） ───────── */

export function Gurenoh() {
  return (
    <g {...stroke}>
      {/* ほのおの つばさ */}
      <Mirror>
        <path className="mon-flame" d="M88 172 C44 166 8 128 6 70 C20 92 34 96 44 88 C40 58 50 34 68 18 C66 48 76 64 94 74 C92 104 92 138 98 156 Z" fill={D} />
        <path d="M84 154 C56 146 32 122 26 96 C38 108 50 106 56 96 C56 76 62 60 70 50 C72 72 80 84 92 92 Z" fill={C} {...flat} opacity={0.92} />
        <path d="M80 138 C64 132 50 118 44 104 C54 110 62 108 66 100 C70 110 76 116 86 120 Z" fill="#fff" {...flat} opacity={0.55} />
      </Mirror>
      {/* しっぽ＋ほのお */}
      <path d="M156 206 C198 222 234 194 224 152 C218 174 200 184 172 182 Z" fill={A} />
      <path className="mon-flame" d="M222 156 C202 138 212 110 226 92 C229 114 240 124 237 148 C233 162 226 164 222 156 Z" fill={C} />
      <path d="M227 148 C220 138 224 126 228 118 C230 130 235 134 233 146 Z" fill="#fff" {...flat} opacity={0.7} />
      {/* あし・からだ */}
      <Mirror>
        <ellipse cx={94} cy={222} rx={21} ry={11.5} fill={A} />
        <path d="M82 226 L84 220 M94 227 L94 221 M106 226 L104 220" fill="none" strokeWidth={2.6} opacity={0.55} />
      </Mirror>
      <ellipse cx={120} cy={182} rx={50} ry={43} fill={A} />
      <path d="M120 150 C142 150 154 168 154 187 C154 207 139 220 120 220 C101 220 86 207 86 187 C86 168 98 150 120 150 Z" fill={B} {...flat} />
      <path d="M92 172 H148 M88 190 H152 M94 207 H146" fill="none" strokeWidth={2.6} opacity={0.22} />
      <Cross x={120} y={188} r={13} />
      <Mirror>
        <ellipse cx={68} cy={176} rx={13} ry={20} transform="rotate(26 68 176)" fill={A} />
      </Mirror>
      {/* つの */}
      <Mirror>
        <path d="M82 72 C62 58 52 32 60 6 C72 30 92 42 108 56 Z" fill={C} />
        <path d="M68 40 C72 48 80 56 90 62" fill="none" strokeWidth={2.6} opacity={0.35} />
        <path d="M64 104 L36 96 L60 124 Z" fill={C} />
      </Mirror>
      {/* あたま */}
      <ellipse cx={120} cy={104} rx={60} ry={50} fill={A} />
      <path className="mon-flame" d="M120 64 C101 50 111 24 123 6 C129 28 147 38 139 60 C135 70 125 70 120 64 Z" fill={D} />
      <path d="M121 58 C112 50 117 38 122 30 C126 42 134 46 130 56 C128 62 124 62 121 58 Z" fill={C} {...flat} />
      <ellipse cx={120} cy={128} rx={31} ry={17.5} fill={B} {...flat} />
      <Shine x={78} y={84} rx={8} ry={15} />
      <Eyes x1={94} x2={146} y={105} r={12.5} brave />
      <circle cx={112} cy={121} r={2.6} fill={O} {...flat} />
      <circle cx={128} cy={121} r={2.6} fill={O} {...flat} />
      <Smile x={120} y={129} w={27} open />
      <Fangs x={120} y={130.5} gap={8} />
      <Blush x1={73} x2={167} y={124} r={8} />
    </g>
  );
}

/* ───────── みず: ウズマキング（うずまきを あやつる うみへびの おう） ───────── */

export function Uzumaking() {
  return (
    <g {...stroke}>
      {/* しっぽの さきと ひれ */}
      <path d="M66 198 C32 200 10 174 20 144 C30 160 46 164 60 160 C64 174 72 184 82 190 Z" fill={A} />
      <path className="mon-flame" d="M22 150 C4 138 4 112 18 94 C22 112 38 120 42 138 C40 150 30 156 22 150 Z" fill={D} />
      <path d="M22 140 C16 130 16 120 20 112" fill="none" strokeWidth={2.6} opacity={0.4} />
      {/* ほこ（うしろ） */}
      <g>
        <path d="M204 224 L204 72" fill="none" strokeWidth={12.5} />
        <path d="M204 224 L204 72" fill="none" stroke={C} strokeWidth={6} />
        <path d="M180 38 C178 60 186 74 204 76 C222 74 230 60 228 38 L219 52 C219 60 213 65 204 65 C195 65 189 60 189 52 Z" fill={C} />
        <path d="M204 22 L215 54 L204 66 L193 54 Z" fill={C} />
        <path d="M200 34 L196 52" fill="none" stroke="#fff" strokeWidth={3} opacity={0.7} />
      </g>
      {/* とぐろ */}
      <path d="M40 206 C40 187 76 178 120 178 C164 178 200 187 200 206 C200 225 164 233 120 233 C76 233 40 225 40 206 Z" fill={A} />
      <path d="M60 216 C84 226 156 226 180 216" fill="none" stroke={B} strokeWidth={7} opacity={0.9} />
      <path d="M54 200 C62 206 70 208 78 208 M186 200 C178 206 170 208 162 208" fill="none" strokeWidth={2.6} opacity={0.35} />
      {/* からだ */}
      <path d="M76 202 C66 172 80 140 120 140 C160 140 174 172 164 202 C150 212 90 212 76 202 Z" fill={A} />
      <path d="M120 152 C140 152 150 168 150 184 C150 198 138 206 120 206 C102 206 90 198 90 184 C90 168 100 152 120 152 Z" fill={B} {...flat} />
      {/* おなかの うずまき */}
      <path d="M120 180 C124 176 130 180 128 186 C126 193 115 194 111 186 C106 176 114 165 125 166 C138 167 144 182 137 194" fill="none" stroke={D} strokeWidth={5} />
      <Mirror>
        <ellipse cx={70} cy={172} rx={12.5} ry={19} transform="rotate(24 70 172)" fill={A} />
      </Mirror>
      {/* ほこを にぎる て */}
      <ellipse cx={198} cy={166} rx={12} ry={11} fill={A} />
      {/* みみの ひれ */}
      <Mirror>
        <path d="M66 96 C40 84 18 92 8 112 C22 112 30 118 34 128 C44 122 56 122 68 126 Z" fill={D} />
        <path d="M60 104 C44 100 30 104 22 112 M62 114 C52 114 44 118 40 122" fill="none" strokeWidth={2.6} opacity={0.4} />
      </Mirror>
      {/* あたま */}
      <ellipse cx={120} cy={102} rx={59} ry={49} fill={A} />
      <ellipse cx={120} cy={126} rx={30} ry={17} fill={B} {...flat} />
      {/* おうかん */}
      <path d="M90 64 L84 26 L105 44 L120 16 L135 44 L156 26 L150 64 C132 56 108 56 90 64 Z" fill={C} />
      <Cross x={120} y={47} r={6.5} fill={D} w={4.5} />
      <circle cx={84} cy={26} r={4.5} fill={D} strokeWidth={3} />
      <circle cx={156} cy={26} r={4.5} fill={D} strokeWidth={3} />
      <circle cx={120} cy={16} r={5} fill={D} strokeWidth={3} />
      <Shine x={78} y={86} rx={8} ry={14} />
      <Eyes x1={95} x2={145} y={103} r={12.5} brave />
      {/* ひげ */}
      <Mirror>
        <path d="M94 124 C76 126 62 138 58 156 C54 166 44 166 42 158" fill="none" stroke={O} strokeWidth={6.5} />
        <path d="M94 124 C76 126 62 138 58 156 C54 166 44 166 42 158" fill="none" stroke={D} strokeWidth={2.6} />
      </Mirror>
      <circle cx={113} cy={119} r={2.4} fill={O} {...flat} />
      <circle cx={127} cy={119} r={2.4} fill={O} {...flat} />
      <Smile x={120} y={127} w={24} open />
      <Fangs x={120} y={128.5} gap={7} />
      <Blush x1={74} x2={166} y={122} r={8} />
    </g>
  );
}

/* ───────── くさ: ダイジュオー（えだの つのに 花が さく もりの おう） ───────── */

function Blossom({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g>
      {[0, 72, 144, 216, 288].map((deg) => (
        <ellipse key={deg} cx={x} cy={y - r * 0.6} rx={r * 0.42} ry={r * 0.58} transform={`rotate(${deg} ${x} ${y})`} fill={D} stroke={O} strokeWidth={2.6} />
      ))}
      <circle cx={x} cy={y} r={r * 0.28} fill={C} stroke="none" />
    </g>
  );
}

function Leaf({ x, y, r, rot, fill = A }: { x: number; y: number; r: number; rot: number; fill?: string }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <path d={`M0 0 C${-r * 0.7} ${-r * 0.5} ${-r * 0.6} ${-r * 1.5} 0 ${-r * 2} C${r * 0.6} ${-r * 1.5} ${r * 0.7} ${-r * 0.5} 0 0 Z`} fill={fill} stroke={O} strokeWidth={3} />
      <path d={`M0 ${-r * 0.3} L0 ${-r * 1.5}`} fill="none" stroke={O} strokeWidth={2} opacity={0.4} />
    </g>
  );
}

export function Daijuoh() {
  const antler = 'M96 68 C84 50 70 40 52 30 M74 44 C60 46 46 44 34 52 M62 36 C60 24 62 14 70 6 M86 54 C84 40 88 28 98 20';
  return (
    <g {...stroke}>
      {/* はっぱの しっぽ */}
      <Leaf x={166} y={204} r={22} rot={62} />
      <Leaf x={164} y={196} r={17} rot={28} fill={B} />
      {/* えだの つの（花と はっぱ） */}
      <Mirror>
        <path d={antler} fill="none" strokeWidth={16} />
        <path d={antler} fill="none" stroke={C} strokeWidth={8.5} />
        <Leaf x={36} y={50} r={8} rot={-70} />
        <Leaf x={100} y={22} r={8} rot={30} />
        <Blossom x={50} y={27} r={11} />
        <Blossom x={71} y={6} r={9} />
      </Mirror>
      {/* みみ */}
      <Mirror>
        <path d="M68 92 C44 76 22 80 10 96 C26 108 48 114 72 110 Z" fill={A} />
        <path d="M62 96 C46 88 32 90 24 96 C36 104 50 106 64 104 Z" fill={D} {...flat} opacity={0.85} />
      </Mirror>
      {/* あし（ひづめ）・からだ */}
      <Mirror>
        <ellipse cx={95} cy={221} rx={19} ry={11.5} fill={A} />
        <path d="M78 224 C80 232 110 232 112 224 Z" fill={C} strokeWidth={3.5} />
      </Mirror>
      <ellipse cx={120} cy={184} rx={48} ry={41} fill={A} />
      <ellipse cx={120} cy={194} rx={29} ry={25} fill={B} {...flat} />
      <Mirror>
        <ellipse cx={72} cy={184} rx={12} ry={18} transform="rotate(22 72 184)" fill={A} />
      </Mirror>
      <Cross x={120} y={198} r={10.5} w={6} />
      {/* むねの ふさふさ */}
      <path d="M74 146 C64 160 74 172 86 168 C86 184 104 188 112 178 C116 186 124 186 128 178 C136 188 154 184 154 168 C166 172 176 160 166 146 Z" fill={B} />
      {/* かたの はっぱ */}
      <Leaf x={78} y={160} r={11} rot={-125} />
      <Leaf x={162} y={160} r={11} rot={125} />
      {/* あたま */}
      <ellipse cx={120} cy={104} rx={57} ry={49} fill={A} />
      <path d="M120 108 C140 108 152 120 150 134 C148 146 136 152 120 152 C104 152 92 146 90 134 C88 120 100 108 120 108 Z" fill={B} {...flat} />
      {/* ひたいの わかば */}
      <Leaf x={120} y={78} r={9} rot={-24} fill={C} />
      <Leaf x={120} y={78} r={9} rot={24} fill={C} />
      <Shine x={80} y={86} rx={8} ry={14} />
      <Eyes x1={95} x2={145} y={104} r={12.5} brave />
      <ellipse cx={120} cy={123} rx={8} ry={5.5} fill={O} {...flat} />
      <path d="M120 128 L120 134" fill="none" strokeWidth={3.5} />
      <CatMouth x={120} y={134} />
      <Blush x1={76} x2={164} y={124} r={8} />
      {/* まう 花びら */}
      <ellipse cx={22} cy={150} rx={5} ry={8} transform="rotate(-30 22 150)" fill={D} strokeWidth={2.6} />
      <ellipse cx={214} cy={132} rx={5} ry={8} transform="rotate(35 214 132)" fill={D} strokeWidth={2.6} />
    </g>
  );
}

/* ───────── ひかり: サンライオ（たいようの たてがみの ライオン） ───────── */

function sunRays(cx: number, cy: number): { d: string; long: boolean }[] {
  return Array.from({ length: 12 }, (_, i) => {
    const long = i % 2 === 0;
    const mid = (Math.PI / 6) * i - Math.PI / 2;
    const half = (Math.PI / 180) * (long ? 15 : 13);
    const tip = long ? 96 : 84;
    const base = 60;
    const p = (rad: number, r: number) => `${(cx + Math.cos(rad) * r).toFixed(1)} ${(cy + Math.sin(rad) * r).toFixed(1)}`;
    return { d: `M${p(mid - half, base)} L${p(mid, tip)} L${p(mid + half, base)} Z`, long };
  });
}

export function Sunraio() {
  const rays = sunRays(120, 104);
  return (
    <g {...stroke}>
      {/* しっぽ＋たいようの ふさ */}
      <path d="M160 206 C196 214 222 196 220 168" fill="none" strokeWidth={15} />
      <path d="M160 206 C196 214 222 196 220 168" fill="none" stroke={A} strokeWidth={7} />
      <polygon className="mon-flame" points={starPoints(220, 160, 19, 0.55)} fill={C} strokeWidth={4} />
      <circle cx={220} cy={160} r={6} fill={B} {...flat} />
      {/* あし・からだ */}
      <Mirror>
        <ellipse cx={94} cy={222} rx={21} ry={11.5} fill={A} />
        <path d="M82 226 L84 220 M94 227 L94 221 M106 226 L104 220" fill="none" strokeWidth={2.6} opacity={0.5} />
      </Mirror>
      <ellipse cx={120} cy={186} rx={47} ry={40} fill={A} />
      <ellipse cx={120} cy={194} rx={29} ry={26} fill={B} {...flat} />
      <Cross x={120} y={197} r={11} fill={D} w={6} />
      <Mirror>
        <ellipse cx={73} cy={184} rx={12.5} ry={18} transform="rotate(24 73 184)" fill={A} />
      </Mirror>
      {/* たいようの たてがみ（ゆっくり まわる） */}
      <g className="mon-sunspin">
        {rays.map((r, i) => (
          <path key={i} d={r.d} fill={r.long ? C : D} />
        ))}
        <circle cx={120} cy={104} r={66} fill={C} />
      </g>
      <circle cx={120} cy={104} r={57} fill={D} {...flat} opacity={0.28} />
      {/* みみ */}
      <Mirror>
        <circle cx={78} cy={62} r={15} fill={A} />
        <circle cx={78} cy={63} r={7.5} fill={D} {...flat} opacity={0.8} />
      </Mirror>
      {/* あたま */}
      <ellipse cx={120} cy={106} rx={50} ry={44} fill={A} />
      <ellipse cx={120} cy={124} rx={27} ry={17} fill={B} {...flat} />
      {/* ひたいの たいよう */}
      <circle cx={120} cy={77} r={7} fill={D} strokeWidth={3} />
      <path d="M120 64 L120 67 M108 70 L110 72.5 M132 70 L130 72.5 M106 80 L109 79.5 M134 80 L131 79.5" fill="none" strokeWidth={3} />
      <Shine x={86} y={90} rx={7} ry={13} />
      <Eyes x1={98} x2={142} y={105} r={12} brave />
      <path d="M113 115 L127 115 L120 122 Z" fill={D} strokeWidth={3} />
      <CatMouth x={120} y={123} />
      <Fangs x={120} y={126} gap={8} />
      <circle cx={100} cy={124} r={1.8} fill={O} {...flat} />
      <circle cx={140} cy={124} r={1.8} fill={O} {...flat} />
      <Blush x1={82} x2={158} y={121} r={7.5} />
      <Twinkle x={26} y={196} r={9} fill={B} />
      <Twinkle x={206} y={30} r={7} fill={B} />
    </g>
  );
}

/* ───────── やみ: ツキカゲロウ（みかづきを せおう かげの おおかみ） ───────── */

export function Tsukikagerou() {
  return (
    <g {...stroke}>
      {/* せなかの 大きな みかづき */}
      <path className="mon-moonglow" d="M124 6 A98 98 0 1 0 222 108 A77 77 0 1 1 124 6 Z" fill={C} />
      <path d="M96 22 C62 36 42 66 40 100" fill="none" stroke="#fff" strokeWidth={5} opacity={0.6} />
      {/* かげの しっぽ */}
      <path d="M156 208 C196 224 234 196 226 150 C216 174 198 182 174 178 Z" fill={A} />
      <path className="mon-flame" d="M225 156 C210 138 214 112 230 94 C232 116 240 128 239 148 C236 160 229 162 225 156 Z" fill={D} />
      {/* かげの えりまき */}
      <path className="mon-flame" d="M74 142 C42 150 24 178 34 206 C42 192 54 188 64 192 C60 176 68 162 84 156 Z" fill={D} />
      {/* あし・からだ */}
      <Mirror>
        <ellipse cx={95} cy={222} rx={20} ry={11.5} fill={A} />
        <ellipse cx={93} cy={225} rx={11} ry={5.5} fill={B} {...flat} />
      </Mirror>
      <ellipse cx={120} cy={186} rx={46} ry={40} fill={A} />
      <path d="M86 160 C84 176 92 184 100 180 C100 194 114 200 120 190 C126 200 140 194 140 180 C148 184 156 176 154 160 Z" fill={B} />
      <Cross x={120} y={206} r={8.5} w={5.5} />
      <Mirror>
        <ellipse cx={74} cy={186} rx={12} ry={18} transform="rotate(22 74 186)" fill={A} />
      </Mirror>
      {/* みみ */}
      <Mirror>
        <path d="M76 76 L58 6 L114 54 Z" fill={A} />
        <path d="M78 62 L68 26 L98 52 Z" fill={D} {...flat} />
      </Mirror>
      {/* ほほの け */}
      <Mirror>
        <path d="M70 104 L36 114 L60 128 L42 148 L84 146 Z" fill={A} />
      </Mirror>
      {/* あたま */}
      <ellipse cx={120} cy={104} rx={56} ry={48} fill={A} />
      <path d="M120 104 C146 104 160 120 156 136 C152 150 138 154 120 154 C102 154 88 150 84 136 C80 120 94 104 120 104 Z" fill={B} {...flat} />
      {/* ひたいの みかづき */}
      <path d="M120 62 A12 12 0 1 0 132 76 A9 9 0 1 1 120 62 Z" fill={C} strokeWidth={3} />
      <Shine x={80} y={86} rx={7.5} ry={14} />
      <Eyes x1={95} x2={145} y={103} r={12.5} brave />
      <path d="M112 119 L128 119 L120 127 Z" fill={O} strokeWidth={3} />
      <Smile x={120} y={131} w={28} open />
      {/* みかづきの きば */}
      <g fill="#fff" stroke={O} strokeWidth={2.2} strokeLinejoin="round">
        <path d="M107 132 C106 140 109 145 113 147 C111 142 112 137 114 133 Z" />
        <path d="M133 132 C134 140 131 145 127 147 C129 142 128 137 126 133 Z" />
      </g>
      <Blush x1={76} x2={164} y={124} r={7.5} />
      <Twinkle x={24} y={40} r={8} fill={D} />
      <Twinkle x={212} y={222} r={6.5} fill={C} />
    </g>
  );
}
