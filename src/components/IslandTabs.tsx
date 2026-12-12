import { stageOf } from '../data/stages';

interface Props {
  /** ならべる しま（だん）。順番どおり */
  dans: readonly number[];
  value: number;
  onChange: (dan: number) => void;
  /** しまごとの しるし（「！」など）。なければ 出さない */
  badge?: (dan: number) => boolean;
  className?: string;
  /** ★4 でんせつの タブ（でんせつが いる時だけ 出す）。 */
  legend?: { on: boolean; onSelect: () => void };
}

/** しまの タブ（なかま・がったいで、しまごとに 子を ならべる）。しまが 1つだけの時は 出さない。 */
export function IslandTabs({ dans, value, onChange, badge, className, legend }: Props) {
  if (dans.length + (legend ? 1 : 0) <= 1) return null;
  return (
    <div className={`island-tabs${className ? ` ${className}` : ''}`} role="tablist" aria-label="しま">
      {dans.map((dan) => (
        <button
          key={dan}
          role="tab"
          aria-selected={dan === value && !legend?.on}
          className={`island-tab island-tab-${stageOf(dan).theme}${dan === value && !legend?.on ? ' island-tab-on' : ''}`}
          onClick={() => onChange(dan)}
        >
          <b>{dan}</b>のしま
          {badge?.(dan) && <span className="island-tab-badge">！</span>}
        </button>
      ))}
      {legend && (
        <button role="tab" aria-selected={legend.on} className={`island-tab island-tab-legend${legend.on ? ' island-tab-on' : ''}`} onClick={legend.onSelect}>
          でんせつ
        </button>
      )}
    </div>
  );
}
