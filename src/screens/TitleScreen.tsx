import { useRef, useState } from 'react';
import { Backdrop } from '../components/ui';
import { PARTNER_KEYS, partnerMonId } from '../data/monsters';
import { useStage } from '../layout/StageContext';
import { Mon } from '../monsters/Mon';
import { useGame } from '../store/gameStore';
import { ParentMenu } from './ParentMenu';

const LOGO_TAPS = 5;
const LOGO_WINDOW_MS = 3000;

export function TitleScreen() {
  const save = useGame((s) => s.save);
  const start = useGame((s) => s.startFromTitle);
  const [menu, setMenu] = useState(false);
  const { portrait } = useStage();
  const taps = useRef<number[]>([]);

  // ロゴを5回タップ → 保護者用かくしメニュー
  const onLogo = () => {
    const now = performance.now();
    taps.current = [...taps.current.filter((t) => now - t < LOGO_WINDOW_MS), now];
    if (taps.current.length >= LOGO_TAPS) {
      taps.current = [];
      setMenu(true);
    }
  };

  const cast = save.partner
    ? [partnerMonId(save.partner, save.partnerStage)]
    : PARTNER_KEYS.map((k) => partnerMonId(k, 1));

  return (
    <div className="screen title-screen">
      <Backdrop variant="day" />
      <div className="title-logo" onPointerDown={onLogo}>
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
      <p className="title-sub outlined">5のしまの ぼうけん</p>

      <div className="title-cast">
        {cast.map((id, i) => (
          <Mon key={id} id={id} size={cast.length === 1 ? 230 : portrait ? 152 : 170} bob style={{ animationDelay: `${i * 0.3}s` }} />
        ))}
      </div>

      <button className="btn btn-primary btn-big title-start" onClick={start}>
        {save.partner ? 'つづきから' : 'はじめる'}
      </button>
      <p className="title-note">おとは でないよ</p>

      {menu && <ParentMenu onClose={() => setMenu(false)} />}
    </div>
  );
}
