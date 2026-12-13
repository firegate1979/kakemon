import type { EnemyStars } from '../engine/enemyStars';
import { CHALLENGER_GOAL } from '../engine/challenge';
import type { TeamPower } from '../engine/party';

export function EnemyStarBadge({ stars, compact = false }: { stars: EnemyStars; compact?: boolean }) {
  return <span className="enemy-star" data-stars={stars} data-compact={compact} aria-label={`モヤつよさ ★${stars}`}>
    <span aria-hidden="true">
      {!compact && 'モヤ '}★{stars}
      {(stars === 3 || stars === 5) && <span className="enemy-star-mark">{stars === 3 ? ' ⚡' : ' 👑'}</span>}
    </span>
  </span>;
}

export function PowerIncrease({ amount }: { amount: number }) {
  return amount > 0 ? <small className="power-increase">▲UP! (+{amount})</small> : null;
}

export function TeamPowerPanel({ power, previous }: { power: TeamPower; previous?: TeamPower }) {
  return <div className="team-power-panel" aria-live="polite">
    <strong>⭐ チームパワー {power.total} <PowerIncrease amount={power.total - (previous?.total ?? power.total)} /></strong>
    <div className="team-power-stats">
      {([['hp', '❤ げんき'], ['attack', '⚔ ついげき'], ['defense', '🛡 まもり']] as const).map(([key, label]) =>
        <span key={key}>{label} <b>{power[key]}</b> <PowerIncrease amount={power[key] - (previous?.[key] ?? power[key])} /></span>
      )}
    </div>
  </div>;
}

export function ChallengerGauge({ stars, gained }: { stars: number; gained?: number }) {
  return <div className="challenger-gauge">
    <b>🔥 チャレンジャーほし <span>{stars}/{CHALLENGER_GOAL}{gained ? ` (+${gained})` : ''}</span></b>
    <div role="meter" aria-label="チャレンジャーほし" aria-valuenow={stars} aria-valuemin={0} aria-valuemax={CHALLENGER_GOAL}>
      {Array.from({ length: CHALLENGER_GOAL }, (_, i) => <span key={i} data-on={i < stars} aria-hidden="true">★</span>)}
    </div>
  </div>;
}
