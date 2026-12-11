import { useRef, useState } from 'react';
import { Backdrop, TypeBadge } from '../components/ui';
import { MONS, PARTNERS, PARTNER_KEYS, type PartnerKey } from '../data/monsters';
import { fx } from '../fx/particles';
import { stagePoint, useStage } from '../layout/StageContext';
import { Mon } from '../monsters/Mon';
import { useGame } from '../store/gameStore';

const CARD_X: Record<PartnerKey, number> = { fire: 212, water: 512, grass: 812 };

export function ChooseScreen() {
  const choosePartner = useGame((s) => s.choosePartner);
  const [picked, setPicked] = useState<PartnerKey | null>(null);
  const [decided, setDecided] = useState(false);
  const { portrait } = useStage();
  const cardRefs = useRef<Partial<Record<PartnerKey, HTMLButtonElement | null>>>({});

  /** カードの まんなか（たてむきは ならびが変わるので実測する）。 */
  const cardCenter = (key: PartnerKey): [number, number] => (portrait ? stagePoint(cardRefs.current[key]) : null) ?? [CARD_X[key], 330];

  const pick = (key: PartnerKey) => {
    if (decided) return;
    setPicked(key);
    const [x, y] = cardCenter(key);
    fx()?.stars(x, y, 8, 0.6);
  };

  const decide = () => {
    if (!picked || decided) return;
    setDecided(true);
    const [x, y] = cardCenter(picked);
    fx()?.ring(x, y, '#fff7ae', 220);
    fx()?.stars(x, y, 22, 1.1);
    window.setTimeout(() => choosePartner(picked), 900);
  };

  return (
    <div className="screen choose-screen">
      <Backdrop variant="day" />
      <h1 className="screen-title outlined">あいぼうを えらぼう！</h1>
      <div className="choose-cards">
        {PARTNER_KEYS.map((key) => {
          const mon = MONS[PARTNERS[key].forms[0]];
          const state = picked === key ? (decided ? ' choose-card-decided' : ' choose-card-picked') : picked ? ' choose-card-dim' : '';
          return (
            <button
              key={key}
              ref={(el) => {
                cardRefs.current[key] = el;
              }}
              className={`choose-card${state}`}
              onClick={() => pick(key)}
            >
              <Mon id={mon.id} size={portrait ? 150 : 210} bob={picked === key} />
              <span className="choose-info">
                <span className="choose-name">{mon.name}</span>
                <TypeBadge type={mon.type} />
                <span className="choose-copy">{PARTNERS[key].catchcopy}</span>
              </span>
            </button>
          );
        })}
      </div>
      <div className="choose-foot">
        {picked ? (
          <button className="btn btn-primary btn-big" onClick={decide} disabled={decided}>
            {MONS[PARTNERS[picked].forms[0]].name}に きめた！
          </button>
        ) : (
          <p className="hint-text outlined">すきな こを タップしてね</p>
        )}
      </div>
    </div>
  );
}
