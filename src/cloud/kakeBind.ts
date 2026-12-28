// Connects the かけモン store to the family cloud (kept apart from kakeCloud.ts
// so the adapter can be unit-tested without the game store).
import { useEffect } from 'react';
import { useGame } from '../store/gameStore';
import { bindKakeCloud, kakeCloud } from './kakeCloud';

const calm = (screen: string) => screen === 'title' || screen === 'home' || screen === 'map';
/** A battle (questions) is on screen: a screen change into it starts no cloud request. */
const playing = (screen: string) => screen === 'battle'||screen==='festival';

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
      // every return home (or to the map) pulls + pushes and applies a deferred change;
      // every other break (result, evolution, gacha, zukan, party…) pushes this
      // iPad's play right away (remote changes wait for a calm screen)
      if (next.screen !== prev.screen && next.screen !== 'title' && !playing(next.screen)) queueMicrotask(() => void kakeCloud.syncAll(calm(next.screen) ? 'home' : 'break'));
    });
    return () => { off(); stop(); };
  }, []);
}
