import { useState } from 'react';
import { MONS, partnerMonId } from '../data/monsters';
import { ownedCount } from '../engine/gacha';
import { masteredCount } from '../engine/mastery';
import { DAN, MULTIPLIERS } from '../engine/types';
import { WILD_IDS } from '../data/monsters';
import { useGame } from '../store/gameStore';

function formatDate(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** 保護者用かくしメニュー（ロゴを5回タップ）。ここだけ漢字を使う。 */
export function ParentMenu({ onClose }: { onClose: () => void }) {
  const save = useGame((s) => s.save);
  const setReducedFx = useGame((s) => s.setReducedFx);
  const setDifficulty = useGame((s) => s.setDifficulty);
  const resetAll = useGame((s) => s.resetAll);
  const [confirmReset, setConfirmReset] = useState(false);
  const [tab, setTab] = useState<0 | 1>(0); // たてむきだけ: 2つの列をタブで切りかえる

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
          <button className={`btn btn-small${tab === 0 ? ' btn-on' : ''}`} onClick={() => setTab(0)}>
            プレイ記録
          </button>
          <button className={`btn btn-small${tab === 1 ? ' btn-on' : ''}`} onClick={() => setTab(1)}>
            定着・設定
          </button>
        </div>

        <div className={`parent-body parent-tab-${tab}`}>
          <section className="parent-col">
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
                <b>{masteredCount(save.mastery)} / 9</b>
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
                  {partnerName} / {save.bossDefeated ? '撃破ずみ' : save.bossUnlocked ? '解放ずみ' : '未解放'}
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
                      <td>{r.mode === 'boss' ? 'ぬし' : 'ぼうけん'}</td>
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

          <section className="parent-col">
            <h3>{DAN}の段の定着</h3>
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
                  const f = save.mastery[b];
                  return (
                    <tr key={b}>
                      <td>
                        {DAN} × {b} = {DAN * b}
                      </td>
                      <td>{'★'.repeat(f.level) + '☆'.repeat(2 - f.level)}</td>
                      <td>{f.correct}</td>
                      <td>{f.wrong}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <h3>設定</h3>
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
            <div className="parent-row">
              <div>
                <b>てきの つよさ</b>
                <p>「やさしい」＝敵HP約7割・攻撃半分</p>
              </div>
              <span className="segmented" role="group" aria-label="てきの つよさ">
                <button className={`segmented-btn${save.difficulty === 'easy' ? ' segmented-on' : ''}`} onClick={() => setDifficulty('easy')} aria-pressed={save.difficulty === 'easy'}>
                  やさしい
                </button>
                <button className={`segmented-btn${save.difficulty === 'normal' ? ' segmented-on' : ''}`} onClick={() => setDifficulty('normal')} aria-pressed={save.difficulty === 'normal'}>
                  ふつう
                </button>
              </span>
            </div>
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
            <p className="parent-note">データはこの端末の中（localStorage）だけに保存され、外部には送信されません。音は一切出ません。</p>
          </section>
        </div>
      </div>
    </div>
  );
}
