import { describe, expect, it } from 'vitest';
import { initialMastery } from '../engine/mastery';
import { BACKUP_APP, BACKUP_FORMAT, backupFileName, exportBackup, parseBackup } from './backup';
import { freshSave, type SaveData } from './saveData';

function played(): SaveData {
  const save = freshSave();
  save.partner = 'water';
  save.partnerStage = 2;
  save.introDone = true;
  save.introDans = [5];
  save.currentDan = 5;
  save.sessionCount = 18;
  save.medals = 77;
  save.totalMedals = 410;
  save.masteryByDan[5][4] = { level: 2, levelSession: 6, seen: 9, correct: 8, wrong: 1 };
  save.stages[5] = { unlocked: true, bossUnlocked: true, bossDefeated: true };
  // ぬしを たおした しまの 次（2のしま）は ひらいている
  save.stages[2] = { unlocked: true, bossUnlocked: false, bossDefeated: false };
  save.collection = {
    hitoden: { count: 3, kizuna: 2, shiny: true, seen: true },
    koinobon: { count: 1, kizuna: 0, shiny: false, seen: true },
    tentogo: { count: 0, kizuna: 0, shiny: false, seen: true },
  };
  save.party = ['gotchi', 'koinobon'];
  save.evoPoints = { hitoden: 60 };
  save.plus = { hitoden: 1 };
  save.lastFusion = { baseId: 'hitoden', materials: ['hitoden'], targetId: 'koinobon', pointsBefore: 0, pointsAfter: 60, plusBefore: 0, plusAfter: 1, evolutions: 0, targetWasNew: false };
  save.stamps = 11;
  save.dailyDay = '2026-12-12';
  save.dailyTickets = 1;
  save.log = [{ at: 1765500000000, mode: 'adventure', total: 12, firstTry: 12, medals: 20, maxCombo: 12, seconds: 130, dan: 5 }];
  return save;
}

describe('セーブの 書き出し／読み込み（バックアップ）', () => {
  it('書き出して 読みこむと まったく 同じ セーブに もどる', () => {
    const save = played();
    const text = exportBackup(save, new Date(2026, 11, 12, 9, 30));
    const result = parseBackup(text);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.save).toEqual(save);
    expect(typeof result.exportedAt).toBe('string');
  });

  it('ファイルは かけモンの しるし と セーブだけ（個人情報・端末の じょうほうは 入らない）', () => {
    const file = JSON.parse(exportBackup(played(), new Date(2026, 11, 12))) as Record<string, unknown>;
    expect(Object.keys(file).sort()).toEqual(['app', 'exportedAt', 'format', 'save']);
    expect(file.app).toBe(BACKUP_APP);
    expect(file.format).toBe(BACKUP_FORMAT);
    expect(backupFileName(new Date(2026, 11, 2))).toBe('kakemon-save-20261202.json');
  });

  it('むかしの かたち（だんごとに なる前）の バックアップも そのまま 読める', () => {
    const mastery = initialMastery();
    mastery[2] = { level: 2, levelSession: 3, seen: 4, correct: 4, wrong: 0 };
    const v1 = {
      partner: 'fire',
      partnerStage: 1,
      introDone: true,
      mastery,
      sessionCount: 5,
      medals: 30,
      totalMedals: 90,
      collection: { hanago: { count: 2, kizuna: 1, shiny: false } },
      bossUnlocked: true,
      bossDefeated: false,
      party: ['hanago'],
    };
    const result = parseBackup(JSON.stringify({ app: 'kakemon', format: 1, exportedAt: '2026-12-01T00:00:00.000Z', save: v1 }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.save.masteryByDan[5][2].level).toBe(2);
    // ぬしバトルが ひらいていた むかしのセーブは、おおモヤ③・⑥を もう こえている ことに なる
    expect(result.save.stages[5]).toEqual({ adventureStarted: true, unlocked: true, bossUnlocked: true, bossDefeated: false, wall3: true, wall6: true, sugorokuNode: 'n14' });
    expect(result.save.collection.hanago.count).toBe(2);
    expect(result.save).toMatchObject({ partner: 'fire', medals: 30, party: ['hanago'] });
  });

  it('localStorage の なかみ（{ state: { save } }）を そのまま はりつけても 読める', () => {
    const save = played();
    const result = parseBackup(JSON.stringify({ state: { save }, version: 1 }));
    expect(result.ok && result.save.medals).toBe(77);
  });

  it('ちがう ファイル・こわれた ファイルは 読みこまない（いまの セーブは かわらない）', () => {
    expect(parseBackup('こんにちは')).toEqual({ ok: false, error: 'not-json' });
    expect(parseBackup('')).toEqual({ ok: false, error: 'not-json' });
    expect(parseBackup('[1,2,3]')).toEqual({ ok: false, error: 'not-kakemon' });
    expect(parseBackup('{"app":"other","save":{}}')).toEqual({ ok: false, error: 'not-kakemon' });
    expect(parseBackup('{"app":"kakemon"}')).toEqual({ ok: false, error: 'not-kakemon' });
    // あいぼうを えらぶ前の データ
    expect(parseBackup(exportBackup(freshSave()))).toEqual({ ok: false, error: 'empty' });
    expect(parseBackup(JSON.stringify({ app: 'kakemon', save: { partner: 'dragon' } }))).toEqual({ ok: false, error: 'empty' });
  });

  it('値が こわれていても 形を そろえて 読む（アプリが とまらない）', () => {
    const result = parseBackup(JSON.stringify({ app: 'kakemon', save: { partner: 'grass', medals: 12, collection: { hitoden: { count: 'たくさん' } }, party: 'x', stages: 3, evoPoints: [1, 2] } }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.save.collection.hitoden.count).toBe(0);
    expect(result.save.party).toEqual([]);
    expect(result.save.stages[5].unlocked).toBe(true);
    expect(result.save.evoPoints).toEqual({});
  });

  it('すごろく項目（dice・powerUp・sugorokuNode・sugorokuBranch・sugorokuClaimed）も バックアップで そのまま 復元する', () => {
    const save = played();
    save.dice = 3;
    save.powerUp = true;
    save.stages[2] = {
      unlocked: true,
      bossUnlocked: false,
      bossDefeated: false,
      wall3: true,
      sugorokuNode: 'n8a',
      sugorokuBranch: 'safe',
      sugorokuClaimed: ['n1', 'n6a', 'n7a', 'n8a'],
    };
    const parsed = parseBackup(exportBackup(save, new Date(2026, 11, 12)));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.save).toEqual(save);
  });
});
