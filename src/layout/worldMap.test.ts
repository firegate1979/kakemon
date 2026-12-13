import { describe, expect, it } from 'vitest';
import { STAGE_ORDER } from '../data/stages';
import { useGame } from '../store/gameStore';
import { freshSave } from '../store/saveData';
import { computeStage } from './stage';
import { MAP_HIT, worldMapLayout } from './worldMap';

const ARCHIPELAGO = [1, 10, 5, 2, 3, 4, 6, 7, 8, 9];
const CONTINENT = [11, 12, 15, 13, 14, 16, 18, 17, 19];

describe('ぼうけんの ちず', () => {
  it.each([[1024, 768], [390, 844], [375, 667], [400, 465]])('%s×%sでは航路が進行順につながり、タップ領域が重ならない', (w, h) => {
    const stage = computeStage(w, h);
    for (const [continent, order] of [[false, ARCHIPELAGO], [true, CONTINENT]] as const) {
      const map = worldMapLayout(continent, stage.portrait, stage.h);
      expect(map.nodes.map(({ dan }) => dan)).toEqual(order);
      expect(map.routes.map(({ from, to }) => [from, to])).toEqual(order.slice(1).map((dan, i) => [order[i], dan]));
      for (const [i, node] of map.nodes.entries()) {
        expect(node.x - MAP_HIT.width / 2).toBeGreaterThanOrEqual(0);
        expect(node.x + MAP_HIT.width / 2).toBeLessThanOrEqual(map.width);
        expect(node.y - MAP_HIT.top).toBeGreaterThanOrEqual(0);
        expect(node.y + MAP_HIT.bottom).toBeLessThanOrEqual(map.height);
        for (const peer of map.nodes.slice(i + 1)) {
          expect(Math.abs(node.x - peer.x) >= MAP_HIT.width ||
            Math.abs(node.y - peer.y) >= MAP_HIT.top + MAP_HIT.bottom, `${node.dan} / ${peer.dan}`).toBe(true);
        }
      }
    }
  });

  it.each(STAGE_ORDER)('%sのだんは初回とびいしを経由し、以降はすごろくへ直接進む', (dan) => {
    const original = useGame.getState();
    try {
      useGame.setState({ save: { ...freshSave(), partner: 'fire' }, screen: 'map' });
      const { unlockIsland, selectIsland, finishIntro } = useGame.getState();
      if (dan !== 1) {
        selectIsland(dan);
        expect(useGame.getState().screen).toBe('map');
        expect(unlockIsland(dan)).toBe(true);
      }
      selectIsland(dan);
      expect(useGame.getState()).toMatchObject({ screen: 'intro', introReturnTo: 'quest', save: { currentDan: dan } });
      finishIntro();
      expect(useGame.getState().screen).toBe('quest');
      useGame.getState().go('map');
      selectIsland(dan);
      expect(useGame.getState()).toMatchObject({ screen: 'quest', save: { currentDan: dan } });
    } finally {
      useGame.setState(original);
    }
  });
});
