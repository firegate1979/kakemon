import { useEffect, useRef, useState } from 'react';
import { chooseBgm } from '../audio/useBgm';
import { Backdrop } from '../components/ui';
import { PARTNER_KEYS, partnerMonId } from '../data/monsters';
import { stageOf } from '../data/stages';
import { useStage } from '../layout/StageContext';
import { Mon } from '../monsters/Mon';
import { useGame } from '../store/gameStore';
import { hasSaveData } from '../store/saveData';
import { ParentHoldButton } from '../components/ParentHoldButton';
import { ParentMenu } from './ParentMenu';
import { beforePlay, kakeCloud } from '../cloud/kakeCloud';
import { CloudBadge } from '../cloud/ui';

const LOGO_TAPS = 5;
const LOGO_WINDOW_MS = 3000;
const PARENT_HOLD_MS = 900;

export function TitleScreen() {
  const save = useGame((s) => s.save);
  const start = useGame((s) => s.startFromTitle);
  const startNewGame = useGame((s) => s.startNewGame);
  const [menu, setMenu] = useState(false);
  const [confirmNew, setConfirmNew] = useState(false);
  const [soundPrompt, setSoundPrompt] = useState<'continue' | 'new' | null>(null);
  const { portrait } = useStage();
  const taps = useRef<number[]>([]);
  const hold = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const cancelHold = () => clearTimeout(hold.current);
  useEffect(() => () => clearTimeout(hold.current), []);
  const hasSave = hasSaveData(save);

  // ロゴを5回タップ → 保護者用かくしメニュー
  const onLogo = () => {
    if (confirmNew || soundPrompt || menu) return;
    cancelHold();
    hold.current = setTimeout(() => {
      taps.current = [];
      setMenu(true);
    }, PARENT_HOLD_MS);
    const now = performance.now();
    taps.current = [...taps.current.filter((t) => now - t < LOGO_WINDOW_MS), now];
    if (taps.current.length >= LOGO_TAPS) {
      cancelHold();
      taps.current = [];
      setMenu(true);
    }
  };

  const begin = (kind: 'continue' | 'new') => {
    if (!save.bgmAsked) setSoundPrompt(kind);
    else if (kind === 'new') startNewGame();
    else beforePlay(start);
  };

  const answerSoundPrompt = (on: boolean, trusted: boolean) => {
    chooseBgm(on, trusted);
    if (soundPrompt === 'new') startNewGame();
    else beforePlay(start);
  };

  const cast = save.partner
    ? [partnerMonId(save.partner, save.partnerStage)]
    : PARTNER_KEYS.map((k) => partnerMonId(k, 1));

  return (
    <div className={`screen title-screen${hasSave ? ' title-has-save' : ''}`}>
      <Backdrop variant="day" />
      <div className="parent-corner">
        <ParentHoldButton className="parent-hold-home" onOpen={() => { if (!confirmNew && !soundPrompt && !menu) setMenu(true); }} />
        <CloudBadge cloud={kakeCloud} />
      </div>
      <div className="title-logo" onPointerDown={onLogo} onPointerUp={cancelHold} onPointerCancel={cancelHold} onPointerLeave={cancelHold}>
        <svg viewBox="0 0 760 240" width={760} height={240} aria-label="かけモン">
          <defs>
            <linearGradient id="logo-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fff7ae" />
              <stop offset="0.55" stopColor="#ffd23f" />
              <stop offset="1" stopColor="#ff8a3c" />
            </linearGradient>
          </defs>
          {['か', 'け', 'モ', 'ン'].map((ch, i) => (
            <text
              key={ch}
              className="logo-char"
              style={{ animationDelay: `${i * 0.12}s` }}
              x={95 + i * 190}
              y={180}
              textAnchor="middle"
              fontSize={176}
              fontWeight={900}
              fill="url(#logo-fill)"
              stroke="#241445"
              strokeWidth={22}
              strokeLinejoin="round"
              paintOrder="stroke"
            >
              {ch}
            </text>
          ))}
        </svg>
      </div>
      <p className="title-sub outlined">{hasSave ? `${stageOf(save.currentDan).name}の ぼうけん` : 'かけざんの しまの ぼうけん'}</p>

      <div className="title-cast">
        {cast.map((id, i) => (
          <Mon
            key={id}
            id={id}
            size={cast.length === 1 ? (portrait ? 220 : 200) : portrait ? 152 : 170}
            bob
            style={{ animationDelay: `${i * 0.3}s` }}
          />
        ))}
      </div>

      <div className="title-actions" inert={soundPrompt !== null || confirmNew || menu}>
        <button className="btn btn-primary btn-big title-start" onClick={() => begin('continue')}>
          {hasSave ? 'つづきから' : 'はじめる'}
        </button>
        {hasSave && (
          <button className="btn btn-small title-new-game" onClick={() => setConfirmNew(true)}>
            はじめから
          </button>
        )}
      </div>
      {confirmNew && hasSave && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="title-confirm-title">
          <div className="dialog title-confirm-dialog">
            <p id="title-confirm-title" className="dialog-title title-confirm-message">
              きろくが ぜんぶ きえるよ。
              <br />
              ほんとうに はじめから あそぶ？
            </p>
            <div className="dialog-buttons title-confirm-buttons">
              <button className="btn btn-primary btn-big title-confirm-cancel" onClick={() => setConfirmNew(false)}>
                やめる
              </button>
              <button
                className="btn btn-small title-confirm-ok"
                onClick={() => {
                  setConfirmNew(false);
                  begin('new');
                }}
              >
                はじめから
              </button>
            </div>
          </div>
        </div>
      )}

      {soundPrompt && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="bgm-choice-title" aria-describedby="bgm-choice-help">
          <div className="dialog bgm-dialog">
            <h2 id="bgm-choice-title" className="dialog-title">🎵 おんがくを ならす？</h2>
            <p id="bgm-choice-help">いつでも みぎうえで けせるよ</p>
            <div className="bgm-options">
              <button type="button" className="btn btn-primary" data-rapid-tap data-bgm-action onClick={(event) => answerSoundPrompt(true, event.isTrusted)}>🎵 ならす！</button>
              <button type="button" className="btn" data-rapid-tap data-bgm-action onClick={(event) => answerSoundPrompt(false, event.isTrusted)} autoFocus>🔇 おとなしで あそぶ</button>
            </div>
          </div>
        </div>
      )}

      {menu && <ParentMenu onClose={() => setMenu(false)} />}
    </div>
  );
}
