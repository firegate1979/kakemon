import { useEffect, useState } from 'react';
import { dayKey } from '../engine/daily';

/**
 * きょうの 日付キー（端末の ローカル日付）。
 * アプリを ひらいたまま 0時を こえた時・つぎの日に 画面を つけた時も、ちゃんと「きょう」に なおる。
 */
export function useToday(): string {
  const [today, setToday] = useState(() => dayKey(new Date()));
  useEffect(() => {
    const check = () => setToday(dayKey(new Date()));
    const timer = window.setInterval(check, 30_000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
    };
  }, []);
  return today;
}
