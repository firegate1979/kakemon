import type { ComponentPropsWithRef } from 'react';

type Props = Omit<ComponentPropsWithRef<'button'>, 'onClick' | 'onPointerDown' | 'ref'> & {
  reduced: boolean;
  onClick: () => void;
  stopPointerDown?: boolean;
  scrollable?: boolean;
  rapidTap?: boolean;
  visualRef?: (element: HTMLButtonElement | HTMLLabelElement | null) => void;
};

export function supportsNativeHapticSwitch() {
  return typeof navigator !== 'undefined'
    && typeof navigator.vibrate !== 'function'
    && navigator.maxTouchPoints > 0
    && /AppleWebKit/.test(navigator.userAgent)
    && (/iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel');
}

export function HapticButton({
  reduced, disabled, children, onClick, stopPointerDown, scrollable, rapidTap, visualRef,
  className, style, 'aria-label': ariaLabel, ...buttonProps
}: Props) {
  if (reduced || !supportsNativeHapticSwitch()) {
    return (
      <button
        {...buttonProps}
        type={buttonProps.type ?? 'button'}
        ref={visualRef}
        className={className}
        style={style}
        aria-label={ariaLabel}
        data-rapid-tap={rapidTap ? '' : undefined}
        disabled={disabled}
        onPointerDown={stopPointerDown ? (event) => event.stopPropagation() : undefined}
        onClick={(event) => {
          if (stopPointerDown) event.stopPropagation();
          onClick();
        }}
      >
        {children}
      </button>
    );
  }

  // A real label keeps the visible content as the switch's accessible name.
  // In a scroller, let the label receive the gesture so WebKit can distinguish
  // a pan from a tap (WebKit bug 321591).
  return (
    <label
      ref={visualRef}
      className={`haptic-tap${scrollable ? ' haptic-tap-scrollable' : ''}${className ? ` ${className}` : ''}`}
      style={style}
      aria-disabled={disabled || undefined}
      data-disabled={disabled ? '' : undefined}
      onPointerDown={stopPointerDown ? (event) => event.stopPropagation() : undefined}
      onClick={(event) => {
        if (disabled) {
          event.preventDefault();
          return;
        }
        if (stopPointerDown) event.stopPropagation();
      }}
    >
      <input
        type="checkbox"
        {...{ switch: '' }}
        data-haptic-switch=""
        aria-label={ariaLabel}
        disabled={disabled}
        onInput={() => {
          if (!disabled) onClick();
        }}
      />
      {children}
    </label>
  );
}
