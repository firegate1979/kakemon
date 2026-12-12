import { stageOf } from '../data/stages';

interface Props {
  /** ならべる しま（だん）。順番どおり */
  dans: readonly number[];
  value: number;
  onChange: (dan: number) => void;
  /** しまごとの しるし（「！」など）。なければ 出さない */
  badge?: (dan: number) => boolean;
  className?: string;
}

/** しまの タブ（なかま・がったいで、しまごとに 子を ならべる）。しまが 1つだけの時は 出さない。 */
export function IslandTabs({ dans, value, onChange, badge, className }: Props) {
  if (dans.length <= 1) return null;
  return (
    <div className={`island-tabs${className ? ` ${className}` : ''}`} role="tablist" aria-label="しま">
      {dans.map((dan) => (
        <button
          key={dan}
          role="tab"
          aria-selected={dan === value}
          className={`island-tab island-tab-${stageOf(dan).theme}${dan === value ? ' island-tab-on' : ''}`}
          onClick={() => onChange(dan)}
        >
          <b>{dan}</b>のしま
          {badge?.(dan) && <span className="island-tab-badge">！</span>}
        </button>
      ))}
    </div>
  );
}
