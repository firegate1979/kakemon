import type { CSSProperties } from 'react';
import { TYPE_COLOR } from '../data/monsters';
import {
  FILTER_TYPES,
  RARITY_FILTER_LABEL,
  SORT_LABEL,
  type RarityFilter,
  type SortMode,
  type TypeFilter,
} from '../engine/monsterFilter';
import { useStage } from '../layout/StageContext';
import { TypeDot } from './ui';

interface FilterBarProps {
  rarity: RarityFilter;
  type: TypeFilter;
  sort: SortMode;
  onRarityChange: (rarity: RarityFilter) => void;
  onTypeChange: (type: TypeFilter) => void;
  onSortToggle: () => void;
  rarityOptions?: readonly RarityFilter[];
  count: number;
  total: number;
  className?: string;
  compact?: { open: boolean; onToggle: () => void };
}

const DEFAULT_RARITY_OPTIONS: readonly RarityFilter[] = ['all', 5, 4, 3, 2, 1];

/** 一覧の すぐ上に おく 2だん フィルターバー（1だん目: ★・カテゴリ＋並びかえ / 2だん目: ぞくせい丸チップ＋かず）。 */
export function MonsterFilterBar({
  rarity,
  type,
  sort,
  onRarityChange,
  onTypeChange,
  onSortToggle,
  rarityOptions = DEFAULT_RARITY_OPTIONS,
  count,
  total,
  className,
  compact,
}: FilterBarProps) {
  const { portrait } = useStage();
  const dotSize = portrait ? 23 : 26;

  const rarityRow = (
    <div className="mfilter-row mfilter-row-rarity">
      {rarityOptions.map((opt) => {
        const active = rarity === opt;
        return (
          <button
            key={String(opt)}
            type="button"
            aria-pressed={active}
            className={`mfilter-chip mfilter-rarity-${String(opt)}${active ? ' mfilter-chip-on' : ''}`}
            onClick={() => onRarityChange(opt)}
          >
            {RARITY_FILTER_LABEL[opt]}
          </button>
        );
      })}
      <button
        type="button"
        className="mfilter-sort"
        onClick={onSortToggle}
        aria-label={`ならびかえ: ${SORT_LABEL[sort]}`}
      >
        <span aria-hidden="true">⇅</span> {SORT_LABEL[sort]}
      </button>
    </div>
  );

  return (
    <div className={`mfilter${compact ? ' mfilter-compact' : ''}${className ? ` ${className}` : ''}`} role="region" aria-label="しぼりこみ と ならびかえ">
      {!compact && rarityRow}
      <div className="mfilter-row mfilter-row-type">
        <button
          type="button"
          aria-pressed={type === 'all'}
          className={`mfilter-chip mfilter-type-all${type === 'all' ? ' mfilter-chip-on' : ''}`}
          onClick={() => onTypeChange('all')}
        >
          ぜんぶ
        </button>
        {FILTER_TYPES.map((t) => {
          const active = type === t;
          const dim = type !== 'all' && !active;
          const style: CSSProperties | undefined = active ? { background: TYPE_COLOR[t], color: '#fff' } : undefined;
          return (
            <button
              key={t}
              aria-label={compact ? t : undefined}
              type="button"
              aria-pressed={active}
              className={`mfilter-type-chip${active ? ' mfilter-type-chip-on' : ''}${dim ? ' mfilter-type-chip-dim' : ''}`}
              style={style}
              onClick={() => onTypeChange(t)}
            >
              <TypeDot type={t} size={dotSize} iconOnly />
              <span className="mfilter-type-name">{t}</span>
            </button>
          );
        })}
        {compact ? (
          <button type="button" className="mfilter-sort mfilter-expand" aria-expanded={compact.open}
            data-filtered={rarity !== 'all'} onClick={compact.onToggle}>
            🔍 ★・ならびかえ
          </button>
        ) : (
          <span className="mfilter-count" aria-live="polite">
            {count === total ? `${total}ひき` : `${count}/${total}`}
          </span>
        )}
      </div>
      {compact?.open && rarityRow}
    </div>
  );
}

interface EmptyProps {
  filtered: boolean;
  emptyText?: string;
  onReset?: () => void;
}

/** しぼりこみ結果が 0件の ときの 表示（または もともと 0体の ときの メッセージ）。 */
export function MonsterListEmpty({ filtered, emptyText, onReset }: EmptyProps) {
  if (filtered) {
    return (
      <div className="mfilter-empty" role="status">
        <div className="mfilter-empty-card">
          <p className="mfilter-empty-text">みつからなかったよ</p>
          {onReset && (
            <button type="button" className="btn btn-small btn-primary mfilter-reset-btn" onClick={onReset}>
              ぜんぶ に もどす
            </button>
          )}
        </div>
      </div>
    );
  }
  return (
    <div className="mfilter-empty" role="status">
      <div className="mfilter-empty-card">
        <p className="mfilter-empty-text">{emptyText ?? 'まだ いないよ'}</p>
      </div>
    </div>
  );
}
