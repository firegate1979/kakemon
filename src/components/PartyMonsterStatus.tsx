import { evolvesTo, isBossId, MONS, rarityOf } from '../data/monsters';
import { homeDanOf, stageOf } from '../data/stages';
import { strongAgainst, weakAgainst } from '../engine/affinity';
import { canBeBase, fusionNeed, fusionPoints, plusOf, powerUpRule } from '../engine/fusion';
import { pursuitOf, roleOf } from '../engine/party';
import { unitOf } from '../engine/scale';
import { Mon } from '../monsters/Mon';
import { useGame } from '../store/gameStore';
import { PlusBadge } from './PowerUpStats';
import { Hearts, RarityStars, SkillBox, TypeBadge } from './ui';

export function PartyMonsterStatus({ id, inTeam, canEvolve }: { id: string; inTeam: boolean; canEvolve: boolean }) {
  const save = useGame((s) => s.save);
  const { name, type } = MONS[id];
  const plus = plusOf(save.plus, id);
  const max = powerUpRule(id).max;
  const need = fusionNeed(id, plus);
  const direct = !!evolvesTo(id);
  const points = fusionPoints(save.evoPoints, save.plus, save.directEvoPoints ?? {}, id);
  const strong = strongAgainst(type);
  const weak = weakAgainst(type);
  const boss = isBossId(id);
  const unit = unitOf(save.currentDan);

  return (
    <>
      <div className="party-sub-column">
        <section className="party-surface party-status-hero">
          <div className="party-status-art">
            <Mon id={id} size={176} shiny={!!save.collection[id]?.shiny} gems={boss ? 9 : undefined} aura />
          </div>
          <div>
            <div className="party-inline">
              <RarityStars rarity={rarityOf(id)} size={20} />
              {boss && <span>{stageOf(homeDanOf(id) ?? save.currentDan).name}の ぬし</span>}
              {inTeam && <span className="party-tag">いまの なかま</span>}
            </div>
            <h2 className="party-full-name">{name} <PlusBadge plus={plus} /></h2>
            <p><TypeBadge type={type} /></p>
            <p className="party-inline">
              {strong && weak ? (
                <><span className="affinity-good">◎ {strong}に つよい</span><span className="affinity-bad">△ {weak}に にがて</span></>
              ) : <span>どの あいてにも ふつう</span>}
            </p>
            <p className="party-inline">キズナ <Hearts count={save.collection[id]?.kizuna ?? 0} size={19} /></p>
          </div>
        </section>
        {canBeBase(id) && (
          <section className="party-surface party-progress">
            <h2>🌱 {direct ? "しんかポイント" : "パワーアップ"}</h2>
            <p>{!direct && <>+{plus} / +{max} </>}{canEvolve && <b className="affinity-good">▲ しんか できる！</b>}</p>
            <progress aria-label="しんかポイント" max={need || 1} value={need ? Math.min(points, need) : 1} />
            <p>{need ? `${points}/${need}pt` : 'きょうか かんりょう'}</p>
          </section>
        )}
      </div>
      <section className="party-surface party-monster-stats">
        <h2>この子の ちから</h2>
        <dl className="party-stat-grid">
          <div><dt>⚔ ついげき</dt><dd>+{pursuitOf(id, undefined, unit, save.plus[id])}</dd></div>
          <div><dt>❤ げんき</dt><dd>+{roleOf(id, 'hp', undefined, unit, save.plus[id])}</dd></div>
          <div><dt>🛡 まもり</dt><dd>−{roleOf(id, 'def', undefined, unit, save.plus[id])}</dd></div>
        </dl>
        <SkillBox monId={id} />
      </section>
    </>
  );
}
