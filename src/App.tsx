import type { CSSProperties } from 'react';
import { divisionUnlocked } from './engine/division';
import { FxCanvas } from './fx/FxCanvas';
import { StageProvider, useStageFit } from './layout/StageContext';
import { BattleScreen } from './screens/BattleScreen';
import { ChooseScreen } from './screens/ChooseScreen';
import { EvolveScreen } from './screens/EvolveScreen';
import { FusionScreen } from './screens/FusionScreen';
import { GachaScreen } from './screens/GachaScreen';
import { HomeScreen } from './screens/HomeScreen';
import { IntroScreen } from './screens/IntroScreen';
import { MapScreen } from './screens/MapScreen';
import { PartyScreen } from './screens/PartyScreen';
import { QuestScreen } from './screens/QuestScreen';
import { ShopScreen } from './screens/ShopScreen';
import { ResultScreen } from './screens/ResultScreen';
import { TitleScreen } from './screens/TitleScreen';
import { ZukanScreen } from './screens/ZukanScreen';
import { useGame } from './store/gameStore';

function CurrentScreen() {
  const screen = useGame((s) => s.screen);
  const battleKey = useGame((s) => s.battleKey);
  switch (screen) {
    case 'title':
      return <TitleScreen />;
    case 'choose':
      return <ChooseScreen />;
    case 'intro':
      return <IntroScreen />;
    case 'home':
      return <HomeScreen />;
    case 'map':
      return <MapScreen />;
    case 'quest':
      return <QuestScreen />;
    case 'battle':
      return <BattleScreen key={battleKey} />;
    case 'result':
      return <ResultScreen />;
    case 'shop':
      return <ShopScreen />;
    case 'gacha':
      return <GachaScreen />;
    case 'evolve':
      return <EvolveScreen />;
    case 'zukan':
      return <ZukanScreen />;
    case 'party':
      return <PartyScreen />;
    case 'fusion':
      return <FusionScreen />;
  }
}

/**
 * 固定サイズのステージ（よこむき 1024×768 / たてむき 540×高さ）を、画面に合わせて拡大縮小する。
 * スマホを たてに持っても、iPad を よこに置いても、そのまま あそべる。
 */
export function App() {
  const fit = useStageFit();
  const screen = useGame((s) => s.screen);
  const reduced = useGame((s) => s.save.reducedFx);
  const celebrate = useGame((s) => s.celebrateDivision);
  const showDivision = useGame((s) => !s.save.divisionCelebrated && divisionUnlocked(s.save.stages)) && screen !== 'title';

  const stageStyle = {
    width: fit.w,
    height: fit.h,
    left: `calc(50% + ${fit.offsetX}px)`,
    top: `calc(50% + ${fit.offsetY}px)`,
    transform: `translate(-50%, -50%) scale(${fit.scale})`,
    '--stage-w': `${fit.w}px`,
    '--stage-h': `${fit.h}px`,
  } as CSSProperties;

  return (
    <StageProvider value={fit}>
      <div className={`viewport${reduced ? ' reduced-fx' : ''}`}>
        <div className={`stage ${fit.portrait ? 'is-portrait' : 'is-landscape'}`} style={stageStyle}>
          <div className="screen-holder" key={screen} inert={showDivision}>
            <CurrentScreen />
          </div>
          <FxCanvas />
          {showDivision && (
            <div className="overlay division-unlock" role="dialog" aria-modal="true" aria-labelledby="division-unlock-title">
              <div className="division-unlock-card">
                <p>あたらしい わざを おぼえたよ！</p>
                <div className="division-emblem" aria-hidden="true">÷</div>
                <h2 id="division-unlock-title">わけるアタック！</h2>
                <p>２と５の しまを クリア！<br />わりざんで モヤを わけて はらおう！</p>
                <button type="button" className="btn btn-primary" onClick={celebrate} autoFocus>やったー！</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </StageProvider>
  );
}
