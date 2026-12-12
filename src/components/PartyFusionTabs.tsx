import { ticketCount } from '../engine/daily';
import { evolvableBases } from '../engine/fusion';
import { GACHA_COST } from '../engine/gacha';
import { useStage } from '../layout/StageContext';
import { useGame } from '../store/gameStore';
import { MedalIcon } from './ui';

interface Props {
  active: 'party' | 'fusion';
}

/** なかま画面 ↔ がったい画面の 左上1タップ往復タブ（しんか できる子が いると 金▲）。 */
export function PartyFusionTabs({ active }: Props) {
  const save = useGame((s) => s.save);
  const go = useGame((s) => s.go);
  const setFusionBase = useGame((s) => s.setFusionBase);
  const evolveCount = evolvableBases(save.collection, save.evoPoints).length;

  return (
    <div className="pf-switch" role="tablist" aria-label="なかま・がったい">
      <button
        role="tab"
        aria-selected={active === 'party'}
        className={`pf-tab${active === 'party' ? ' pf-tab-on' : ''}`}
        onClick={() => active !== 'party' && go('party')}
      >
        なかま
      </button>
      <button
        role="tab"
        aria-selected={active === 'fusion'}
        className={`pf-tab${active === 'fusion' ? ' pf-tab-on' : ''}`}
        onClick={() => {
          if (active !== 'fusion') {
            setFusionBase(null);
            go('fusion');
          }
        }}
      >
        がったい
        {evolveCount > 0 && (
          <span className="pf-tab-badge" aria-label="しんか できる子が いる">
            ▲
          </span>
        )}
      </button>
    </div>
  );
}

/** なかま・がったい画面のヘッダーに置く所持コイン（メダル）ボタン。タップでガチャ画面へ遷移。 */
export function HeaderMedalButton() {
  const medals = useGame((s) => s.save.medals);
  const tickets = useGame((s) => ticketCount(s.save));
  const go = useGame((s) => s.go);
  const { portrait } = useStage();
  const ready = medals >= GACHA_COST || tickets > 0;

  return (
    <button
      type="button"
      className={`pf-medal-btn${ready ? ' pf-medal-btn-ready' : ''}${tickets > 0 ? ' pf-medal-btn-ticket' : ''}`}
      onClick={() => go('gacha')}
      aria-label={`メダル ${medals}まい・ガチャへ`}
    >
      <MedalIcon size={portrait ? 22 : 32} />
      <span className="pf-medal-value">{medals}</span>
      {portrait ? (
        <span className="pf-medal-arrow" aria-hidden="true">
          ▶
        </span>
      ) : (
        <span className="pf-medal-gacha">ガチャ</span>
      )}
      {tickets > 0 && <span className="pf-medal-dot" aria-hidden="true" />}
    </button>
  );
}
