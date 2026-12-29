import { FamilyDashboard } from '../family/ParentDashboard';
import { ParentMastery } from './ParentMastery';
import { shopItem } from '../engine/shop';
import { useRef, useState, type ChangeEvent } from 'react';
import { MONS, partnerMonId, WILD_IDS } from '../data/monsters';
import { PLAYABLE_DANS, STAGE_ORDER, stageOf } from '../data/stages';
import { ownedCount } from '../engine/gacha';
import { masteredCount, isUnseenMastered } from '../engine/mastery';
import { MULTIPLIERS } from '../engine/types';
import { wallName } from '../engine/wall';
import { BACKUP_ERROR_TEXT, backupFileName, exportBackup, parseBackup } from '../store/backup';
import { useGame } from '../store/gameStore';
import { bossOpen, masteryOf, stageProgress, type SaveData } from '../store/saveData';

function formatDate(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** 保護者用かくしメニュー（ロゴを5回タップ）。ここだけ漢字を使う。 */
export function ParentMenu({ onClose }: { onClose: () => void }) {
  const save = useGame((s) => s.save);
  const setReducedFx = useGame((s) => s.setReducedFx);
  const setBgmMusicEnabled = useGame((s) => s.setBgmMusicEnabled);
  const setSfxEnabled = useGame((s) => s.setSfxEnabled);
  const setBgmVolume = useGame((s) => s.setBgmVolume);
  const setDifficulty = useGame((s) => s.setDifficulty);
  const setQuickPace = useGame((s) => s.setQuickPace);
  const setWallThrill = useGame((s) => s.setWallThrill);
  const resetAll = useGame((s) => s.resetAll);
  const undoShopPurchase = useGame((s) => s.undoShopPurchase);
  const [confirmShopUndo, setConfirmShopUndo] = useState(false);
  const undoLastFusion = useGame((s) => s.undoLastFusion);
  const importSave = useGame((s) => s.importSave);
  const unlockIsland = useGame((s) => s.unlockIsland);
  const startFromIsland = useGame((s) => s.startFromIsland);
  const [confirmSkipDan, setConfirmSkipDan] = useState<number | null>(null);
  const [skipNote, setSkipNote] = useState('');
  const [skipTargetDan, setSkipTargetDan] = useState<number>(2);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmUndo, setConfirmUndo] = useState(false);
  // バックアップ: 書き出した JSON（コピー用）・読みこむ JSON（はりつけ）・読みこみ前の かくにん
  const [exported, setExported] = useState('');
  const [importing, setImporting] = useState(false);
  const [importText, setImportText] = useState('');
  const [pending, setPending] = useState<SaveData | null>(null);
  const [backupNote, setBackupNote] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const dan = save.currentDan;
  const mastery = masteryOf(save, dan);
  const progress = stageProgress(save, dan);
  const unseen = PLAYABLE_DANS.flatMap((d) => {
    const facts = MULTIPLIERS.filter((b) => isUnseenMastered(save.masteryByDan[d]?.[b]));
    return facts.length ? [{ dan: d, facts }] : [];
  });
  const lastFusion = save.lastFusion;
  const purchase = save.shop.lastPurchase;

  /** 書き出し: JSON ファイルを ダウンロード（できない端末のために 文字でも 出す）。どこにも 送信しない。 */
  const onExport = () => {
    const now = new Date();
    const text = exportBackup(save, now);
    setExported(text);
    setImporting(false);
    try {
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = backupFileName(now);
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setBackupNote(`${backupFileName(now)} を保存しました。保存できない端末では、上の文字をコピーしてメモ帳などに残してください。`);
    } catch {
      setBackupNote('上の文字をコピーして、メモ帳などに残してください。');
    }
  };

  const onCopy = () => {
    void navigator.clipboard?.writeText(exported).then(
      () => setBackupNote('コピーしました。'),
      () => setBackupNote('コピーできませんでした。文字を長押しして選択してください。'),
    );
  };

  const tryImport = (text: string) => {
    const result = parseBackup(text);
    if (!result.ok) {
      setPending(null);
      setBackupNote(BACKUP_ERROR_TEXT[result.error]);
      return;
    }
    setPending(result.save);
    setBackupNote('');
  };

  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    void file.text().then(tryImport, () => setBackupNote('ファイルを読めませんでした。'));
  };
  const [tab, setTab] = useState<0 | 1 | 2 | 3>(0);

  const recent = save.log.slice(-6).reverse();
  const totalSeconds = save.log.reduce((s, r) => s + r.seconds, 0);
  const partnerName = save.partner ? MONS[partnerMonId(save.partner, save.partnerStage)].name : '未選択';

  return (
    <div className="overlay parent-overlay">
      <div className="parent-panel">
        <header className="parent-head">
          <h2>保護者メニュー</h2>
          <button className="btn btn-small" onClick={onClose}>
            とじる
          </button>
        </header>

        <div className="parent-tabs">
          <button className={`btn btn-small${tab === 0 ? ' btn-on' : ''}`} onClick={() => setTab(0)} aria-pressed={tab !== 2 && tab === 0}><span className="parent-tab-wide">記録・設定</span><span className="parent-tab-narrow">プレイ記録</span>
          </button>
          <button className={`btn btn-small${tab === 1 ? ' btn-on' : ''}`} onClick={() => setTab(1)} aria-pressed={tab === 1}>
            定着・設定
          </button>
          <button className={'btn btn-small' + (tab === 2 ? ' btn-on' : '')} onClick={() => setTab(2)} aria-pressed={tab === 2}>
            四則習熟マップ
          </button>
          <button className={'btn btn-small'+(tab===3?' btn-on':'')} onClick={()=>setTab(3)} aria-pressed={tab===3}>家族レポート</button>
        </div>

        {tab === 3 ? <FamilyDashboard save={save} onClose={onClose} /> : tab === 2 ? <ParentMastery save={save} /> : <div className={`parent-body parent-tab-${tab}`} data-scroll>
          <section className="parent-col" data-scroll>
            <h3>プレイ記録</h3>
            <ul className="parent-stats">
              <li>
                <span>セッション数</span>
                <b>{save.sessionCount} 回</b>
              </li>
              <li>
                <span>学習した日数（スタンプ）</span>
                <b>{save.stamps} 日</b>
              </li>
              <li>
                <span>合計プレイ時間</span>
                <b>{Math.round(totalSeconds / 60)} 分</b>
              </li>
              <li>
                <span>おぼえた問題（おぼえ度2）</span>
                <b>{masteredCount(mastery)} / 9</b>
              </li>
              <li>
                <span>メダル（所持 / 累計）</span>
                <b>
                  {save.medals} / {save.totalMedals}
                </b>
              </li>
              <li>
                <span>ガチャ / やせいモン</span>
                <b>
                  {save.gachaCount} 回 / {ownedCount(save.collection, WILD_IDS)} ひき
                </b>
              </li>
              <li>
                <span>あいぼう / ぬし</span>
                <b>
                  {partnerName} / {progress.bossDefeated ? '撃破ずみ' : bossOpen(progress) ? '解放ずみ' : '未解放'}
                </b>
              </li>
            </ul>

            <h3>最近のセッション</h3>
            {recent.length === 0 ? (
              <p className="parent-empty">まだ記録がありません。</p>
            ) : (
              <table className="parent-table">
                <thead>
                  <tr>
                    <th>日時</th>
                    <th>種類</th>
                    <th>1回で正解</th>
                    <th>最大コンボ</th>
                    <th>時間</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((r) => (
                    <tr key={r.at}>
                      <td>{formatDate(r.at)}</td>
                      <td>{r.wall ? `${wallName(r.wall)}${r.won === false ? '（撤退）' : ''}` : r.mode === 'boss' ? 'ぬし' : 'ぼうけん'}</td>
                      <td>
                        {r.firstTry} / {r.total}
                      </td>
                      <td>{r.maxCombo}</td>
                      <td>{r.seconds} 秒</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section className="parent-col" data-scroll>
            <h3>{dan}の段の定着</h3>
            <table className="parent-table">
              <thead>
                <tr>
                  <th>問題</th>
                  <th>おぼえ度</th>
                  <th>1回で正解</th>
                  <th>まちがい</th>
                </tr>
              </thead>
              <tbody>
                {MULTIPLIERS.map((b) => {
                  const f = mastery[b];
                  return (
                    <tr key={b}>
                      <td>
                        {dan} × {b} = {dan * b}
                      </td>
                      <td>{'★'.repeat(f.level) + '☆'.repeat(2 - f.level)}</td>
                      <td>{f.correct}</td>
                      <td>{f.wrong}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {unseen.map(({ dan: d, facts }) => (
              <details key={d}>
                <summary>{d}の段（未出題 {facts.length}式あり）</summary>
                <p>{facts.map((b) => `${d} × ${b}`).join('、')}</p>
              </details>
            ))}

            <h3>設定</h3>
            <div className="parent-row">
              <b>BGM</b>
              <button type="button" className={`toggle${save.bgmMusicOn ? ' toggle-on' : ''}`} onClick={() => setBgmMusicEnabled(!save.bgmMusicOn)} aria-label="BGM" aria-pressed={save.bgmMusicOn}>
                <span className="toggle-knob" />
                <span className="toggle-text">{save.bgmMusicOn ? 'ON' : 'OFF'}</span>
              </button>
            </div>
            <div className="parent-row">
              <label htmlFor="parent-bgm-volume"><b>BGMのおおきさ</b></label>
              <div className="parent-bgm-volume">
                <input id="parent-bgm-volume" type="range" min="0" max="100" value={Math.round(save.bgmVolume * 100)} onChange={(event) => setBgmVolume(event.target.valueAsNumber / 100)} />
                <output htmlFor="parent-bgm-volume">{Math.round(save.bgmVolume * 100)}%</output>
              </div>
            </div>
            <div className="parent-row">
              <b>こうかおん（SE）</b>
              <button type="button" className={`toggle${save.sfxOn ? ' toggle-on' : ''}`} onClick={() => setSfxEnabled(!save.sfxOn)} aria-label="こうかおん（SE）" aria-pressed={save.sfxOn}>
                <span className="toggle-knob" />
                <span className="toggle-text">{save.sfxOn ? 'ON' : 'OFF'}</span>
              </button>
            </div>
            <div className="parent-row">
              <div>
                <b>演出ひかえめ</b>
                <p>画面のゆれ・光・粒子を弱くします。</p>
              </div>
              <button className={`toggle${save.reducedFx ? ' toggle-on' : ''}`} onClick={() => setReducedFx(!save.reducedFx)} aria-pressed={save.reducedFx}>
                <span className="toggle-knob" />
                <span className="toggle-text">{save.reducedFx ? 'ON' : 'OFF'}</span>
              </button>
            </div>
            <div className="parent-row parent-row-stack">
              <div>
                <b>てきの つよさ</b>
                <p>やさしい＝カウンターなし・何度でも復活 ／ ふつう＝2回目のダウンでてったい ／ やりごたえ＝強いカウンター・1回でてったい</p>
              </div>
              <span className="segmented" role="group" aria-label="てきの つよさ">
                <button className={`segmented-btn${save.difficulty === 'easy' ? ' segmented-on' : ''}`} onClick={() => setDifficulty('easy')} aria-pressed={save.difficulty === 'easy'}>
                  やさしい
                </button>
                <button className={`segmented-btn${save.difficulty === 'normal' ? ' segmented-on' : ''}`} onClick={() => setDifficulty('normal')} aria-pressed={save.difficulty === 'normal'}>
                  ふつう
                </button>
                <button className={`segmented-btn${save.difficulty === 'hard' ? ' segmented-on' : ''}`} onClick={() => setDifficulty('hard')} aria-pressed={save.difficulty === 'hard'}>
                  やりごたえ
                </button>
              </span>
            </div>
            <div className="parent-row">
              <div>
                <b>かべの スリル</b>
                <p>かべバトル中、18秒ごとにリーダーが力をためます（「やりごたえ」で自動ON）。誤答でモヤモヤ玉が進むのは、すべての難しさで共通です。</p>
              </div>
              <button className={`toggle${save.wallThrill ? ' toggle-on' : ''}`} onClick={() => setWallThrill(!save.wallThrill)} aria-pressed={save.wallThrill}>
                <span className="toggle-knob" />
                <span className="toggle-text">{save.wallThrill ? 'ON' : 'OFF'}</span>
              </button>
            </div>
            <div className="parent-row parent-row-stack">
              <b>はやうちの めやす</b>
              <span className="segmented" role="group" aria-label="はやうちの めやす">
                {([['relaxed', 'ゆっくり'], ['normal', 'ふつう']] as const).map(([pace, label]) => (
                  <button key={pace} className={`segmented-btn${save.quickPace === pace ? ' segmented-on' : ''}`} onClick={() => setQuickPace(pace)} aria-pressed={save.quickPace === pace}>{label}</button>
                ))}
              </span>
            </div>
            <div className="parent-row parent-row-islands">
              <div>
                <b>前の島をクリア済みにして、次の島から始める</b>
                <p>すでにできるようになった前の島を正式に「ぬし撃破・卒業扱い」にし、所持モンスターやメダルはそのまま次の島から冒険を始めます。わり算解放条件（2と5の段のぬし撃破）も正しく引き継がれ、家族クラウドへ自動同期されます。</p>
                {!save.partner && <p className="parent-skip-warn">※ はじめての端末では、さきに「はじめる」でパートナーを選んでから使ってください。</p>}
              </div>
              <div className="parent-skip-box">
                <button
                  type="button"
                  className="btn btn-small btn-primary parent-skip-preset"
                  disabled={!save.partner}
                  onClick={() => {
                    setSkipNote('');
                    setConfirmSkipDan(2);
                  }}
                >
                  🚀 1・10・5の段をクリア済みにして「2の段の島」から始める
                </button>
                <div className="parent-skip-custom">
                  <label htmlFor="parent-skip-select">別の島から始める：</label>
                  <select
                    id="parent-skip-select"
                    value={skipTargetDan}
                    onChange={(e) => {
                      setSkipTargetDan(Number(e.target.value));
                      setSkipNote('');
                    }}
                    disabled={!save.partner}
                  >
                    {PLAYABLE_DANS.filter((d) => STAGE_ORDER.indexOf(d) > 0).map((d) => (
                      <option key={d} value={d}>
                        {d}の段の島（前: {STAGE_ORDER.slice(0, STAGE_ORDER.indexOf(d)).filter((p) => stageOf(p).playable).join('・')}）
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="btn btn-small"
                    disabled={!save.partner}
                    onClick={() => {
                      setSkipNote('');
                      setConfirmSkipDan(skipTargetDan);
                    }}
                  >
                    ここより前をクリア済みにする
                  </button>
                </div>
                {confirmSkipDan !== null && (
                  <div className="parent-skip-confirm" role="alert">
                    <p>
                      <b>
                        {STAGE_ORDER.slice(0, STAGE_ORDER.indexOf(confirmSkipDan)).filter((p) => stageOf(p).playable).join('・')}の段をクリア済みにして、
                        {confirmSkipDan}の段の島から始めますか？
                      </b>
                    </p>
                    <span className="parent-confirm">
                      <button
                        type="button"
                        className="btn btn-small btn-primary"
                        onClick={() => {
                          const target = confirmSkipDan;
                          const prevList = STAGE_ORDER.slice(0, STAGE_ORDER.indexOf(target)).filter((p) => stageOf(p).playable);
                          if (startFromIsland(target)) {
                            setSkipNote(`✅ ${prevList.join('・')}の段をクリア済みにして、${target}の段の島から始められるようにしました！`);
                          }
                          setConfirmSkipDan(null);
                        }}
                      >
                        実行する
                      </button>
                      <button type="button" className="btn btn-small" onClick={() => setConfirmSkipDan(null)}>
                        やめる
                      </button>
                    </span>
                  </div>
                )}
                {skipNote !== '' && <p className="parent-skip-note">{skipNote}</p>}
              </div>
            </div>
            <div className="parent-row parent-row-islands">
              <div>
                <b>しまを ひらく（個別）</b>
                <p>ふつうは前の島のぬしを倒すと開きます。先の段を練習したいときに手動で開けます（開いた島は閉じません）。</p>
              </div>
              <span className="parent-islands">
                {PLAYABLE_DANS.map((d) => {
                  const open = stageProgress(save, d).unlocked;
                  return (
                    <button key={d} className={`btn btn-small${open ? ' btn-on' : ''}`} onClick={() => unlockIsland(d)} disabled={open || !save.partner} aria-label={`${stageOf(d).name}${open ? '（ひらいている）' : 'を ひらく'}`}>
                      {d}のしま{open ? ' ✓' : ''}
                    </button>
                  );
                })}
              </span>
            </div>
            <div className="parent-row">
              <div>
                <b>さいごの がったいを もどす</b>
                <p>
                  {lastFusion?.kiwami
                    ? `${MONS[lastFusion.targetId]?.name ?? '？'}の きわみ進化（ぬしのしるしも戻ります）`
                    : lastFusion?.myth
                    ? `${MONS[lastFusion.targetId]?.name ?? '？'}の しんわがったい（1回分だけ戻せます）`
                    : lastFusion
                    ? `${MONS[lastFusion.baseId]?.name ?? '？'} ＋ ${lastFusion.materials.map((m) => MONS[m]?.name ?? '？').join('・')}（1回分だけ戻せます）`
                    : '戻せる合体はありません（直前の1回分だけ戻せます）。'}
                </p>
              </div>
              {confirmUndo && lastFusion ? (
                <span className="parent-confirm">
                  <button
                    className="btn btn-small btn-danger"
                    onClick={() => {
                      undoLastFusion();
                      setConfirmUndo(false);
                    }}
                  >
                    戻す
                  </button>
                  <button className="btn btn-small" onClick={() => setConfirmUndo(false)}>
                    やめる
                  </button>
                </span>
              ) : (
                <button className="btn btn-small" onClick={() => setConfirmUndo(true)} disabled={!lastFusion}>
                  もどす
                </button>
              )}
            </div>
            <div className="parent-row">
              <div>
                <b>さいごの かいものを もどす</b>
                <p>{purchase ? `${shopItem(purchase.id)?.name}・${purchase.price}メダルを へんきゃく` : 'もどせる かいものは ありません。'}</p>
              </div>
              {confirmShopUndo && purchase ? (
                <span className="parent-confirm">
                  <button className="btn btn-small btn-danger" onClick={() => {
                    undoShopPurchase();
                    setConfirmShopUndo(false);
                  }}>戻す</button>
                  <button className="btn btn-small" onClick={() => setConfirmShopUndo(false)}>やめる</button>
                </span>
              ) : <button className="btn btn-small" disabled={!purchase} onClick={() => setConfirmShopUndo(true)}>もどす</button>}
            </div>
            <div className="parent-row parent-row-backup">
              <div>
                <b>セーブの 書き出し／読み込み</b>
                <p>JSONファイルでバックアップ。機種変更や万一のときに元に戻せます。</p>
              </div>
              <span className="parent-confirm">
                <button className="btn btn-small" onClick={onExport} disabled={!save.partner}>
                  書き出し
                </button>
                <button
                  className={`btn btn-small${importing ? ' btn-on' : ''}`}
                  onClick={() => {
                    setImporting(!importing);
                    setExported('');
                    setPending(null);
                    setBackupNote('');
                  }}
                >
                  読み込み
                </button>
              </span>
            </div>
            {exported !== '' && (
              <div className="parent-backup">
                <textarea className="parent-backup-text" readOnly value={exported} onFocus={(e) => e.currentTarget.select()} aria-label="バックアップの内容" />
                <button className="btn btn-small" onClick={onCopy}>
                  コピー
                </button>
              </div>
            )}
            {importing && (
              <div className="parent-backup">
                <input ref={fileRef} type="file" accept=".json,application/json,text/plain" className="parent-backup-file" onChange={onFile} aria-label="バックアップファイル" />
                <span className="parent-confirm">
                  <button className="btn btn-small" onClick={() => fileRef.current?.click()}>
                    ファイルを選ぶ
                  </button>
                  <button className="btn btn-small" onClick={() => tryImport(importText)} disabled={importText.trim() === ''}>
                    貼り付けた文字を読む
                  </button>
                </span>
                <textarea
                  className="parent-backup-text"
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder="または、書き出した文字をここに貼り付け"
                  aria-label="バックアップの貼り付け"
                />
                {pending && (
                  <div className="parent-backup-confirm">
                    <p>
                      <b>このバックアップに入れ替えます。</b>
                      <br />
                      あいぼう {pending.partner ? MONS[partnerMonId(pending.partner, pending.partnerStage)].name : '？'} ／ セッション {pending.sessionCount} 回 ／ やせいモン{' '}
                      {ownedCount(pending.collection, WILD_IDS)} ひき ／ スタンプ {pending.stamps} 日
                      <br />
                      いまのデータ（セッション {save.sessionCount} 回）は上書きされます。
                    </p>
                    <span className="parent-confirm">
                      <button
                        className="btn btn-small btn-danger"
                        onClick={() => {
                          importSave(pending);
                          onClose();
                        }}
                      >
                        入れ替える
                      </button>
                      <button className="btn btn-small" onClick={() => setPending(null)}>
                        やめる
                      </button>
                    </span>
                  </div>
                )}
              </div>
            )}
            {backupNote !== '' && <p className="parent-backup-note">{backupNote}</p>}
            <div className="parent-row">
              <div>
                <b>データをリセット</b>
                <p>あいぼう・記録・図鑑をすべて消して最初からにします。</p>
              </div>
              {confirmReset ? (
                <span className="parent-confirm">
                  <button
                    className="btn btn-small btn-danger"
                    onClick={() => {
                      resetAll();
                      onClose();
                    }}
                  >
                    本当に消す
                  </button>
                  <button className="btn btn-small" onClick={() => setConfirmReset(false)}>
                    やめる
                  </button>
                </span>
              ) : (
                <button className="btn btn-small btn-danger" onClick={() => setConfirmReset(true)}>
                  リセット
                </button>
              )}
            </div>
            <p className="parent-note">セーブの原本はこの端末内です。「家族レポート」で連携した場合だけ、許可された学習集計を家族用サーバーへ送信します。</p>
          </section>
        </div>}
      </div>
    </div>
  );
}
