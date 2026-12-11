import { beforeEach, describe, expect, it } from 'vitest';
import { useGame } from './gameStore';
import { freshSave } from './saveData';

describe('タイトルからの画面遷移と はじめから リセット', () => {
  beforeEach(() => {
    useGame.setState({
      save: freshSave(),
      screen: 'title',
      battleMode: 'adventure',
      battleKey: 0,
      summary: null,
      pendingJoin: null,
    });
  });

  it('セーブがない時は startFromTitle で あいぼう選択へ すすむ', () => {
    useGame.getState().startFromTitle();
    expect(useGame.getState().screen).toBe('choose');
  });

  it('あいぼう選択済み・とびいし未完了の時は startFromTitle で とびいしへ すすむ', () => {
    useGame.setState({ save: { ...freshSave(), partner: 'fire', introDone: false } });
    useGame.getState().startFromTitle();
    expect(useGame.getState().screen).toBe('intro');
  });

  it('セーブがあり とびいし完了済みの時は startFromTitle で ホームへ すすむ', () => {
    useGame.setState({ save: { ...freshSave(), partner: 'fire', introDone: true } });
    useGame.getState().startFromTitle();
    expect(useGame.getState().screen).toBe('home');
  });

  it('startNewGame は セーブを まっさらに リセットして あいぼう選択へ すすむ', () => {
    useGame.setState({
      save: {
        ...freshSave(),
        partner: 'water',
        introDone: true,
        medals: 50,
        sessionCount: 3,
        collection: { hitoden: { count: 1, kizuna: 2, shiny: false } },
        party: ['hitoden'],
      },
      pendingJoin: 'hitoden',
    });

    useGame.getState().startNewGame();

    const state = useGame.getState();
    expect(state.screen).toBe('choose');
    expect(state.save).toEqual(freshSave());
    expect(state.summary).toBeNull();
    expect(state.pendingJoin).toBeNull();
  });

  it('resetAll は セーブを リセットして タイトルへ もどす', () => {
    useGame.setState({
      save: { ...freshSave(), partner: 'grass', introDone: true, medals: 20 },
      screen: 'home',
    });

    useGame.getState().resetAll();

    const state = useGame.getState();
    expect(state.screen).toBe('title');
    expect(state.save).toEqual(freshSave());
  });
});
