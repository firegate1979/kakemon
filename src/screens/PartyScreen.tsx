import { useEffect, useState } from 'react';
import { Backdrop, Hearts, RarityStars, SkillChips, SkillIcon, SkillList, TypeBadge } from '../components/ui';
import { MONS, partnerMonId, rarityOf, skillsOf, WILD_IDS } from '../data/monsters';
import { hasRoom, isInParty, PARTY_SIZE, partyPerks, recommendParty } from '../engine/party';
import { fx } from '../fx/particles';
import { useStage } from '../layout/StageContext';
import { Mon } from '../monsters/Mon';
import { useGame } from '../store/gameStore';

/**
 * なかま画面: あいぼう（固定）＋ なかま2体を えらぶ。
 * まよわないように「おすすめ」1タップで ★が高い子が ならぶ。
 */
export function PartyScreen() {
  const save = useGame((s) => s.save);
  const go = useGame((s) => s.go);
  const pendingJoin = useGame((s) => s.pendingJoin);
  const setPendingJoin = useGame((s) => s.setPendingJoin);
  const joinParty = useGame((s) => s.joinParty);
  const swapParty = useGame((s) => s.swapParty);
  const leaveParty = useGame((s) => s.leaveParty);
  const autoParty = useGame((s) => s.autoParty);
  const startBattle = useGame((s) => s.startBattle);
  const { portrait } = useStage();

  const party = save.party;
  const owned = WILD_IDS.filter((id) => (save.collection[id]?.count ?? 0) > 0);
  const [selected, setSelected] = useState<string | null>(pendingJoin ?? party[0] ?? owned[0] ?? null);
  // こうたい相手を えらんでいる子（ガチャの「いっしょに いく！」から来た時は 最初から）
  const [swapping, setSwapping] = useState<string | null>(pendingJoin);

  useEffect(() => () => setPendingJoin(null), [setPendingJoin]);

  const partnerId = partnerMonId(save.partner ?? 'fire', save.partnerStage);
  const perks = partyPerks(party);
  const recommended = recommendParty(save.collection, WILD_IDS);
  const isRecommended = recommended.length === party.length && recommended.every((id) => party.includes(id));
  const sel = selected ? MONS[selected] : null;
  const selIn = selected ? isInParty(party, selected) : false;

  const pick = (id: string) => {
    setSelected(id);
    setSwapping(null);
  };

  const onJoin = () => {
    if (!selected) return;
    if (hasRoom(party)) {
      joinParty(selected);
      fx()?.stars(portrait ? 270 : 330, portrait ? 190 : 210, 12, 0.8);
    } else {
      setSwapping(selected);
    }
  };

  const onSlot = (slot: number) => {
    const id = party[slot];
    if (swapping) {
      swapParty(slot, swapping);
      setSelected(swapping);
      setSwapping(null);
      fx()?.stars(portrait ? 270 : 330, portrait ? 190 : 210, 12, 0.8);
      return;
    }
    if (id) pick(id);
  };

  const onAuto = () => {
    autoParty();
    setSwapping(null);
    setSelected(recommended[0] ?? selected);
  };

  return (
    <div className={`screen party-screen${swapping ? ' is-swapping' : ''}`}>
      <Backdrop variant="day" />
      <header className="home-head">
        <h1 className="home-title outlined">なかま</h1>
        <button className="btn btn-small party-home" onClick={() => go('home')}>
          ホームへ
        </button>
      </header>

      <section className="party-team">
        <div className="party-slot party-slot-partner">
          <span className="party-slot-label">あいぼう</span>
          <Mon id={partnerId} size={portrait ? 104 : 132} bob />
          <span className="party-slot-name">{MONS[partnerId].name}</span>
        </div>
        {Array.from({ length: PARTY_SIZE }, (_, slot) => {
          const id = party[slot];
          return (
            <button
              key={slot}
              className={`party-slot${id ? '' : ' party-slot-empty'}${id && selected === id ? ' party-slot-on' : ''}`}
              onClick={() => onSlot(slot)}
            >
              <span className="party-slot-label">なかま {slot + 1}</span>
              {id ? (
                <>
                  <Mon id={id} size={portrait ? 104 : 132} shiny={!!save.collection[id]?.shiny} aura bob style={{ animationDelay: `${0.2 + slot * 0.2}s` }} />
                  <span className="party-slot-name">{MONS[id].name}</span>
                  <SkillChips skills={skillsOf(id)} size={portrait ? 16 : 19} />
                </>
              ) : (
                <span className="party-slot-plus">＋</span>
              )}
              {swapping && <span className="party-slot-swap">{id ? 'こうたい' : 'ここに'}</span>}
            </button>
          );
        })}
      </section>

      <p className="party-perks">
        {swapping ? (
          <b className="party-ask">だれと こうたい する？</b>
        ) : perks.medalBonus + perks.guards + perks.feverBonus === 0 ? (
          <span>なかまを えらぶと とくいわざで たすけてくれるよ</span>
        ) : (
          <>
            {perks.medalBonus > 0 && (
              <span className="party-perk">
                <SkillIcon kind="medal" size={26} />
                メダル <b>+{perks.medalBonus}</b>
              </span>
            )}
            {perks.guards > 0 && (
              <span className="party-perk">
                <SkillIcon kind="guard" size={26} />
                まもり <b>{perks.guards}かい</b>
              </span>
            )}
            {perks.feverBonus > 0 && (
              <span className="party-perk">
                <SkillIcon kind="fever" size={26} />
                フィーバー <b>+{perks.feverBonus}もん</b>
              </span>
            )}
          </>
        )}
      </p>

      <section className="party-roster">
        {WILD_IDS.map((id) => {
          const have = (save.collection[id]?.count ?? 0) > 0;
          const inTeam = isInParty(party, id);
          return (
            <button
              key={id}
              className={`party-card party-card-r${rarityOf(id)}${selected === id ? ' party-card-on' : ''}${have ? '' : ' party-card-unknown'}`}
              onClick={() => have && pick(id)}
              disabled={!have}
            >
              <Mon id={id} size={portrait ? 58 : 76} silhouette={!have} shiny={have && !!save.collection[id]?.shiny} />
              <RarityStars rarity={rarityOf(id)} size={portrait ? 12 : 15} />
              {inTeam && <span className="party-card-in">なかま</span>}
            </button>
          );
        })}
      </section>

      <aside className="party-detail">
        {sel && selected ? (
          <>
            <div className="party-detail-art">
              <Mon key={selected} id={selected} size={portrait ? 118 : 170} shiny={!!save.collection[selected]?.shiny} aura bob className="pop-in" />
            </div>
            <div className="party-detail-info">
              <p className="party-detail-rank">
                <RarityStars rarity={rarityOf(selected)} size={portrait ? 22 : 26} label />
              </p>
              <p className="party-detail-name">
                {sel.name} <TypeBadge type={sel.type} />
              </p>
              <SkillList skills={skillsOf(selected)} size={portrait ? 22 : 26} />
              <p className="party-detail-kizuna">
                キズナ <Hearts count={save.collection[selected]?.kizuna ?? 0} size={portrait ? 18 : 20} />
              </p>
            </div>
            {selIn ? (
              <button className="btn party-action" onClick={() => leaveParty(selected)}>
                おやすみ する
              </button>
            ) : (
              <button className={`btn btn-primary party-action${swapping ? ' btn-on' : ' btn-ready'}`} onClick={onJoin}>
                {swapping ? 'うえの なかまを タップ！' : 'いっしょに いく！'}
              </button>
            )}
          </>
        ) : (
          <p className="party-empty">
            まだ なかまが いないよ。
            <br />
            メダルガチャで みつけよう！
          </p>
        )}
      </aside>

      <footer className="party-buttons">
        {owned.length > 0 ? (
          <button className={`btn btn-big party-auto${isRecommended ? ' btn-locked' : ''}`} onClick={onAuto} disabled={isRecommended}>
            おすすめ
            <small>{isRecommended ? 'いまが おすすめ！' : '★が たかい子を えらぶ'}</small>
          </button>
        ) : (
          <button className="btn btn-gacha btn-big" onClick={() => go('gacha')}>
            ガチャへ
          </button>
        )}
        <button className="btn btn-primary btn-big party-start" onClick={() => startBattle('adventure')}>
          ぼうけんへ！
        </button>
      </footer>
    </div>
  );
}
