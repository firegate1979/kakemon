// Connects the かけモン store to the family cloud (kept apart from kakeCloud.ts
// so the adapter can be unit-tested without the game store).
import { useEffect } from 'react';
import { useGame } from '../store/gameStore';
import { bindKakeCloud, kakeCloud } from './kakeCloud';

const calm = (screen: string) => screen === 'title' || screen === 'home' || screen === 'map';

export function useCloudGame() {
  useEffect(() => {
    bindKakeCloud({
      safe: () => calm(useGame.getState().screen),
      apply: (save, envelope) => useGame.getState().applyCloudMerge(save, envelope),
    });
    const stop = kakeCloud.listen();
    const off = useGame.subscribe((next, prev) => {
      // every finished question / battle / purchase is a committed save: push it
      if (next.save !== prev.save) kakeCloud.committed('kake');
      // every return home (or to the map) pulls + pushes and applies a deferred change
      if (next.screen !== prev.screen && calm(next.screen) && next.screen !== 'title') queueMicrotask(() => void kakeCloud.syncAll('home'));
    });
    return () => { off(); stop(); };
  }, []);
}
