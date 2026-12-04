import { useCallback, useEffect, useState } from 'react';

// 남은 초를 세는 타이머. start(초)로 시작하고, 1초마다 다시 그린다.
// 끝난 시각을 기준으로 세므로 탭이 백그라운드에서 멈췄다 돌아와도 실제 남은 시간을 보여 준다
export function useCountdown() {
  const [deadline, setDeadline] = useState<number | null>(null);
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (deadline === null) return;
    const id = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= deadline) window.clearInterval(id);
    }, 1000);
    return () => window.clearInterval(id);
  }, [deadline]);

  const start = useCallback((seconds: number) => {
    const current = Date.now();
    setNow(current);
    setDeadline(current + seconds * 1000);
  }, []);
  const reset = useCallback(() => setDeadline(null), []);

  const remaining =
    deadline === null ? 0 : Math.max(0, Math.ceil((deadline - now) / 1000));
  return {
    remaining,
    // 시작했는지(서버가 남은 시간을 줬는지)
    running: deadline !== null,
    // 시작한 뒤 0이 됐는지 (시작 전에는 false)
    expired: deadline !== null && remaining === 0,
    start,
    reset,
  };
}

// 초를 "9:05"처럼 분:초로 쓴다
export function formatCountdown(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}
