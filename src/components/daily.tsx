import { STAMP_CARD_SIZE, STAMP_MEDAL_AT, STAMP_MEDAL_BONUS, stampsOnCard } from '../engine/daily';
import { MedalIcon } from './ui';

const starPoints = (cx: number, cy: number, outer: number, inner: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outer : inner;
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');

const STAR_20 = starPoints(20, 20.5, 10.5, 4.6);
const STAR_SMALL = starPoints(0, 0, 6, 2.4);

/**
 * 「きょうの ガチャ」の カプセル。
 * - fog: まだ クリアしていない（モヤに つつまれている）
 * - shiny: いろちがい かくてい（金色で キラキラ）
 */
export function DailyCapsule({ size = 64, fog = false, shiny = false }: { size?: number; fog?: boolean; shiny?: boolean }) {
  const top = fog ? '#b6aecd' : shiny ? '#ffd23f' : '#ff7aa8';
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      overflow="visible"
      aria-hidden="true"
      className={`daily-capsule${fog ? ' daily-capsule-fog' : ''}${shiny ? ' daily-capsule-shiny' : ''}`}
    >
      <g className="daily-capsule-body" stroke="#241445" strokeWidth={4} strokeLinejoin="round">
        <path d="M8 32 a24 24 0 0 0 48 0 Z" fill={fog ? '#e2deee' : '#fff'} />
        <path d="M8 32 a24 24 0 0 1 48 0 Z" fill={top} />
        <path d="M17 22 a17 17 0 0 1 12 -9" fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" opacity={0.75} />
        <rect x={5} y={28} width={54} height={8} rx={4} fill={fog ? '#d5cfe6' : '#fff3b0'} />
        {shiny && <polygon points={starPoints(40, 20, 7, 3)} fill="#fff" strokeWidth={2} />}
      </g>
      {shiny && (
        <g fill="#fff6c2" stroke="#b97a00" strokeWidth={1.2} strokeLinejoin="round">
          <g transform="translate(6 10)">
            <polygon className="daily-twinkle" points={STAR_SMALL} />
          </g>
          <g transform="translate(60 14)">
            <polygon className="daily-twinkle daily-twinkle-2" points={STAR_SMALL} />
          </g>
          <g transform="translate(56 54)">
            <polygon className="daily-twinkle daily-twinkle-3" points={STAR_SMALL} />
          </g>
        </g>
      )}
      {fog && (
        <g className="daily-fog" fill="#8f86ad">
          <g className="daily-fog-a" opacity={0.9}>
            <circle cx={12} cy={42} r={13} />
            <circle cx={30} cy={48} r={14} />
            <circle cx={50} cy={44} r={12} />
          </g>
          <g className="daily-fog-b" fill="#c9c2dd" opacity={0.92}>
            <circle cx={8} cy={24} r={9} />
            <circle cx={22} cy={36} r={10} />
            <circle cx={44} cy={34} r={11} />
            <circle cx={58} cy={26} r={8} />
          </g>
        </g>
      )}
    </svg>
  );
}

/** おしてある スタンプ（赤い ほしの はんこ）。 */
function StampMark({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true" className="stamp-mark">
      <circle cx={20} cy={20} r={16.5} fill="#ffe5df" stroke="#e8452c" strokeWidth={3.5} />
      <circle cx={20} cy={20} r={12.5} fill="none" stroke="#e8452c" strokeWidth={1.2} strokeDasharray="2 2.6" opacity={0.7} />
      <polygon points={STAR_20} fill="#e8452c" />
    </svg>
  );
}

/**
 * 7マスの スタンプカード。休んでも 減らない（空白の日は ない）。
 * 4こめは メダル、7こめは いろちがいの カプセルが もらえる（まだの マスに 絵で 見せる）。
 *
 * - fresh: いま おした スタンプ（1〜7）。ポンッと おす 演出を つける
 * - today: さいごの スタンプが きょうの分（わくを 光らせる）
 */
export function StampCard({
  stamps,
  size = 36,
  fresh = 0,
  today = false,
  label,
}: {
  stamps: number;
  size?: number;
  fresh?: number;
  today?: boolean;
  label?: string;
}) {
  const filled = stampsOnCard(stamps);
  return (
    <div className="stamp-card" role="img" aria-label={`スタンプ ${filled}こ（${STAMP_CARD_SIZE}こで いっぱい）`}>
      {label && <span className="stamp-card-label">{label}</span>}
      <span className="stamp-cells">
        {Array.from({ length: STAMP_CARD_SIZE }, (_, i) => {
          const no = i + 1;
          const on = no <= filled;
          const cls = [
            'stamp-cell',
            on ? 'stamp-cell-on' : '',
            on && no === fresh ? 'stamp-cell-fresh' : '',
            on && today && no === filled ? 'stamp-cell-today' : '',
            no === STAMP_CARD_SIZE ? 'stamp-cell-goal' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <span key={no} className={cls} style={{ width: size, height: size }}>
              {on ? (
                <StampMark size={size} />
              ) : no === STAMP_MEDAL_AT ? (
                <MedalIcon size={Math.round(size * 0.62)} />
              ) : no === STAMP_CARD_SIZE ? (
                <DailyCapsule size={Math.round(size * 0.7)} shiny />
              ) : null}
              {/* いま おした スタンプの ごほうび（4こめ: メダル / 7こめ: いろちがい） */}
              {on && no === fresh && no === STAMP_MEDAL_AT && <span className="stamp-pop">+{STAMP_MEDAL_BONUS}</span>}
              {on && no === fresh && no === STAMP_CARD_SIZE && <span className="stamp-pop stamp-pop-goal">キラキラ！</span>}
            </span>
          );
        })}
      </span>
    </div>
  );
}
