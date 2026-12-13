import { useEffect, useLayoutEffect, useState } from 'react';
import { useGame } from '../store/gameStore';
import { bgm, type Mood, type Track } from './bgm';

/** Settings changes can resume an existing context. Only trusted gestures can create one. */
export function useBgm() {
  const enabled = useGame((s) => s.save.bgmOn);
  const musicEnabled = useGame((s) => s.save.bgmMusicOn);
  const effectsEnabled = useGame((s) => s.save.sfxOn);
  const volume = useGame((s) => s.save.bgmVolume);
  useLayoutEffect(() => {
    bgm.setHidden(document.hidden);
    bgm.setVolume(volume);
    bgm.setMusicEnabled(musicEnabled);
    bgm.setEffectsEnabled(effectsEnabled);
    bgm.setEnabled(enabled);
  }, [enabled, volume, musicEnabled, effectsEnabled]);

  useEffect(() => {
    const visibility = () => bgm.setHidden(document.hidden);
    const unlock = (event: Event) => {
      if (event.target instanceof Element && event.target.closest('[data-bgm-action]')) return;
      if (event.isTrusted && useGame.getState().save.bgmOn) bgm.unlock();
    };
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pointerup', unlock, true);
    window.addEventListener('click', unlock, true);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pointerup', unlock, true);
      window.removeEventListener('click', unlock, true);
    };
  }, []);
}

export function useSceneBgm(track: Track | null, mood: Mood = {}) {
  const { combo, fever, hint, thinking, heavy, sparkle, rest, gachaStage } = mood;
  useLayoutEffect(() => {
    if (track === null) return;
    bgm.play(track);
    bgm.setMood({ combo, fever, hint, thinking, heavy, sparkle, rest, gachaStage });
  }, [track, combo, fever, hint, thinking, heavy, sparkle, rest, gachaStage]);
}

export function useThinkingBgm(questionKey: number, answering: boolean, shownAt: number) {
  const enabled = useGame((s) => s.save.bgmOn);
  const [slowQuestion, setSlowQuestion] = useState<number>();
  useEffect(() => {
    if (!answering || !enabled) return;
    const remaining = Math.max(0, 6000 - (performance.now() - shownAt));
    const timeout = window.setTimeout(() => setSlowQuestion(questionKey), remaining);
    return () => window.clearTimeout(timeout);
  }, [answering, enabled, questionKey, shownAt]);
  return answering && slowQuestion === questionKey;
}

export function chooseBgm(enabled: boolean, trusted: boolean) {
  useGame.getState().setBgmEnabled(enabled);
  bgm.setEnabled(enabled);
  if (enabled && trusted) bgm.unlock();
}
