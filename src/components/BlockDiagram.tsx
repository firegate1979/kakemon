/**
 * 長方形のブロック図。「colsこの ブロックが rowsれつ」で cols×rows を見せる（わたさない時は 5この れつ）。
 * 19×19 まで同じ絵をヒントに使う前提の部品。
 */
interface Props {
  rows: number;
  cols?: number;
  /** 1ブロックの大きさ(px) */
  size?: number;
  /** 行の右に「5, 10, 15…」の とびかぞえを出す */
  labels?: boolean;
  /** 行が じゅんばんに あらわれる */
  animate?: boolean;
  /** この行だけ つよく光らせる（1から） */
  highlightRow?: number;
  /** とびかぞえの 字の 大きさ（わたさない時は ブロックに 合わせる。10れつの 小さな ブロックでも 読めるように） */
  labelSize?: number;
}

const ROW_COLORS = ['#ff8a5b', '#ffc93c', '#6fcf6f', '#4dc3ff', '#b58cff'];

export function BlockDiagram({ rows, cols = 5, size = 24, labels = false, animate = true, highlightRow, labelSize }: Props) {
  const font = labelSize ?? size * 0.95;
  const gap = Math.max(3, Math.round(size / 7));
  const splitRows = cols <= 10 && rows >= 6 && rows <= 9;
  const splitCols = cols > 10 ? 10 : !splitRows && cols >= 6 && cols <= 9 ? 5 : 0;
  const split = splitRows || splitCols > 0;
  const block = (row: number, col: number, ones = false) => (
    <span
      key={col}
      className="block"
      style={{ width: size, height: size, background: split ? (ones || (splitRows && row >= 5) ? '#4dc3ff' : '#ffb957') : ROW_COLORS[row % ROW_COLORS.length], borderRadius: size * 0.22 }}
    />
  );
  return (
    <div className={`blocks${animate ? ' blocks-animate' : ''}`} style={{ gap }}>
      {split && <div className="blocks-split-label">{splitRows
        ? `${cols}×5 と ${cols}×${rows - 5}`
        : `${splitCols}×${rows} と ${cols - splitCols}×${rows}`} に わける</div>}
      {Array.from({ length: rows }, (_, r) => (
        <div
          key={r}
          className={`block-row${highlightRow === r + 1 ? ' block-row-hot' : ''}`}
          style={{ gap, alignSelf: splitRows && !labels ? 'center' : undefined, marginTop: splitRows && r === 5 ? gap + 2 : undefined, animationDelay: animate ? `${r * 0.06}s` : undefined }}
        >
          {splitCols > 0 ? (
            <div className="blocks-split">
              <span className="blocks-ten" style={{ gap }}>{Array.from({ length: splitCols }, (_, c) => block(r, c))}</span>
              <span className="blocks-ones" style={{ gap }}>{Array.from({ length: cols - splitCols }, (_, c) => block(r, c, true))}</span>
            </div>
          ) : Array.from({ length: cols }, (_, c) => block(r, c))}
          {labels && (
            <span className="block-label" style={{ fontSize: font, minWidth: font * (split ? 2.7 : 2.1), lineHeight: `${size}px` }}>
              {cols * (r + 1)}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
