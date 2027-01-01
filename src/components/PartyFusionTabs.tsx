import { ShopMedals } from './ShopNavigation';
import { evolvableBases } from '../engine/fusion';
import { useGame } from '../store/gameStore';

interface Props {
  active: 'party' | 'fusion';
}

/** なかま画面 ↔ がったい画面の 左上1タップ往復タブ（しんか できる子が いると 金▲）。 */
export function PartyFusionTabs({ active }: Props) {
  const save = useGame((s) => s.save);
  const go = useGame((s) => s.go);
  const setFusionBase = useGame((s) => s.setFusionBase);
  const evolveCount = evolvableBases(save.collection, save.evoPoints, save.plus, save.directEvoPoints).length;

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

/** なかま・がったい画面のヘッダーから おみせへ。 */
export function HeaderMedalButton() {
  const medals = useGame((s) => s.save.medals);
  return <ShopMedals value={medals} />;
}
