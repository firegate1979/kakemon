/**
 * iPad での誤操作をふせぐ。
 * - ピンチ・ダブルタップ拡大・スクロール・長押しメニュー・文字選択を無効
 * - マルチタッチは1本だけ（2本目の指は無視）
 * - 連打防止（短い間隔のクリックは捨てる）
 */
const CLICK_GAP_MS = 140;
const STALE_POINTER_MS = 2500;

export function installInputGuard(): () => void {
  const opts: AddEventListenerOptions = { passive: false, capture: true };
  const stop = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
  };
  const prevent = (e: Event) => e.preventDefault();
  const inside = (e: Event, selector: string) => e.target instanceof Element && e.target.closest(selector) !== null;
  /** 保護者メニューの 文字入力（バックアップの はりつけ）では、えらぶ・はりつけるを 止めない。 */
  const preventUnlessEditable = (e: Event) => {
    if (!inside(e, 'textarea, input:not([data-haptic-switch])')) e.preventDefault();
  };
  /** たてに スクロールできる所（保護者メニュー）では、ゆびの うごきを 止めない。 */
  const preventUnlessScrollable = (e: TouchEvent) => {
    if (e.touches.length > 1
      || !inside(e, '[data-scroll], textarea, [data-haptic-switch]')) e.preventDefault();
  };

  const onTouchStart = (e: TouchEvent) => {
    if (e.touches.length > 1) stop(e);
  };
  const onWheel = (e: WheelEvent) => {
    if (e.ctrlKey) e.preventDefault();
  };
  const onKey = (e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && ['+', '-', '=', '0'].includes(e.key)) e.preventDefault();
  };

  let activePointer: number | null = null;
  let activeSince = 0;
  const onPointerDown = (e: PointerEvent) => {
    const now = performance.now();
    if (activePointer !== null && e.pointerId !== activePointer && now - activeSince < STALE_POINTER_MS) {
      stop(e);
      return;
    }
    activePointer = e.pointerId;
    activeSince = now;
  };
  const onPointerEnd = (e: PointerEvent) => {
    if (e.pointerId === activePointer) activePointer = null;
  };
  const resetPointer = () => {
    activePointer = null;
  };

  let lastClick = 0;
  const onClick = (e: MouseEvent) => {
    // Native switches and independently opening capsules handle repeat taps locally.
    if (inside(e, '[data-haptic-switch], .haptic-tap, [data-rapid-tap]')) return;
    const now = performance.now();
    if (now - lastClick < CLICK_GAP_MS) {
      stop(e);
      return;
    }
    lastClick = now;
  };

  const listeners: [EventTarget, string, EventListener][] = [
    [document, 'touchstart', onTouchStart as EventListener],
    [document, 'touchmove', preventUnlessScrollable as EventListener],
    [document, 'gesturestart', prevent],
    [document, 'gesturechange', prevent],
    [document, 'gestureend', prevent],
    [document, 'dblclick', prevent],
    [document, 'contextmenu', preventUnlessEditable],
    [document, 'selectstart', preventUnlessEditable],
    [document, 'dragstart', prevent],
    [document, 'wheel', onWheel as EventListener],
    [document, 'keydown', onKey as EventListener],
    [document, 'pointerdown', onPointerDown as EventListener],
    [document, 'pointerup', onPointerEnd as EventListener],
    [document, 'pointercancel', onPointerEnd as EventListener],
    [document, 'click', onClick as EventListener],
    [window, 'blur', resetPointer],
  ];
  for (const [target, type, fn] of listeners) target.addEventListener(type, fn, opts);
  return () => {
    for (const [target, type, fn] of listeners) target.removeEventListener(type, fn, opts);
  };
}
