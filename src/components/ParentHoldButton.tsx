import { useEffect, useRef, useState } from 'react';

const HOLD_MS = 900;
const RING_R = 13;
const RING_C = 2 * Math.PI * RING_R;

export function ParentHoldButton({ onOpen, className = '' }: { onOpen: () => void; className?: string }) {
  const [holding, setHolding] = useState(false);
  const [hint, setHint] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hintTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const opened = useRef(false);

  const clear = () => {
    clearTimeout(timer.current);
    timer.current = undefined;
    setHolding(false);
  };

  useEffect(() => () => {
    clearTimeout(timer.current);
    clearTimeout(hintTimer.current);
  }, []);

  const onDown = () => {
    clear();
    opened.current = false;
    setHint(false);
    setHolding(true);
    timer.current = setTimeout(() => {
      opened.current = true;
      setHolding(false);
      onOpen();
    }, HOLD_MS);
  };

  const onUp = () => {
    const didOpen = opened.current;
    clear();
    if (!didOpen) {
      setHint(true);
      clearTimeout(hintTimer.current);
      hintTimer.current = setTimeout(() => setHint(false), 1800);
    }
  };

  return (
    <button
      type="button"
      className={`parent-hold-btn${holding ? ' is-holding' : ''}${className ? ` ${className}` : ''}`}
      onPointerDown={onDown}
      onPointerUp={onUp}
      onPointerCancel={clear}
      onPointerLeave={clear}
      onContextMenu={(e) => e.preventDefault()}
      aria-label="おうちのひと（0.9秒長押しで保護者メニュー）"
    >
      <span className="parent-hold-ring" aria-hidden="true">
        <svg viewBox="0 0 32 32" width={26} height={26}>
          <circle className="parent-hold-track" cx={16} cy={16} r={RING_R} />
          <circle
            className="parent-hold-fill"
            cx={16}
            cy={16}
            r={RING_R}
            strokeDasharray={RING_C}
            strokeDashoffset={holding ? 0 : RING_C}
          />
        </svg>
        <span className="parent-hold-key">🔑</span>
      </span>
      <span className="parent-hold-label">{holding ? 'そのまま…' : hint ? 'ながおししてね' : 'おうちのひと'}</span>
    </button>
  );
}
