import { pursuitOf, roleOf } from '../engine/party';
import { PowerIncrease } from './ChallengeBadges';
import { RoleIcon } from './ui';

const STAT_LABEL = { atk: 'ついげき', hp: 'げんき', def: 'ぼうぎょ' };

export function PlusBadge({ plus }: { plus: number }) {
  return plus > 0 ? <span className="plus-badge">+{plus}</span> : null;
}

export function PowerUpStats({ id, plus, unit, from }: { id: string; plus: number; unit: number; from?: number }) {
  const stats = (level: number) => [
    pursuitOf(id, undefined, unit, level),
    roleOf(id, 'hp', undefined, unit, level),
    roleOf(id, 'def', undefined, unit, level),
  ];
  const previous = from === undefined ? null : stats(from);
  const values = stats(plus);
  return (
    <span className="power-up-stats">
      {(['atk', 'hp', 'def'] as const).map((kind, i) => values[i] > 0 && (
        <span key={kind} aria-label={STAT_LABEL[kind] + ' ' + values[i]}>
          <RoleIcon kind={kind} size={16} />
          {values[i]}{previous && <PowerIncrease amount={values[i] - previous[i]} />}
        </span>
      ))}
    </span>
  );
}
