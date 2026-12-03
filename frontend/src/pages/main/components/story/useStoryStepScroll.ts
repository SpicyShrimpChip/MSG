import { useEffect, useRef, type RefObject } from 'react';

// 휠 한 번(트랙패드 관성까지 한 덩어리)에 한 단계만 넘기기 위한 값
// 이보다 작은 휠 움직임은 손떨림으로 보고 무시한다
const MIN_WHEEL_DELTA = 4;
// 한 단계를 넘긴 뒤 다음 휠을 받기까지 최소 시간(장면 전환 0.64초와 비슷하게)
const MIN_LOCK_MS = 650;
// 휠 이벤트가 이만큼 끊겨야 한 동작이 끝난 것으로 본다(트랙패드 관성이 이어지는 동안 또 넘기지 않게)
const WHEEL_IDLE_MS = 180;

interface Options {
  trackRef: RefObject<HTMLElement | null>;
  step: number;
  total: number;
  goTo: (index: number) => void;
}

// 소개 무대가 화면에 고정된 동안 스크롤 한 번에 한 단계씩 넘긴다.
// - 마우스 휠·트랙패드: 휠을 가로채 다음 단계 자리로 부드럽게 옮긴다. 첫 단계에서 위로, 마지막 단계에서 아래로는 평소 스크롤
// - 터치(폰·태블릿): 휠이 없으므로 단계 자리마다 스크롤 스냅 지점을 두고, 문서에 가까운 지점에 멈추는 스냅(proximity)을 켠다.
//   지점이 없는 위아래 구역은 평소처럼 자유롭게 움직인다. 마우스 휠에 스냅을 켜면 한 칸 굴린 뒤 제자리로 되돌아가므로 터치에서만 켠다
export function useStoryStepScroll({ trackRef, step, total, goTo }: Options) {
  const stepRef = useRef(step);
  const goToRef = useRef(goTo);
  useEffect(() => {
    stepRef.current = step;
    goToRef.current = goTo;
  });

  useEffect(() => {
    let lockedAt = 0;
    let lastWheelAt = 0;

    const onWheel = (event: WheelEvent) => {
      // 확대(ctrl+휠·트랙패드 집기)와 가로 스크롤은 건드리지 않는다
      if (event.ctrlKey) return;
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      if (Math.abs(event.deltaY) < MIN_WHEEL_DELTA) return;
      const track = trackRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      const pinned = rect.top <= 2 && rect.bottom >= window.innerHeight - 2;
      if (!pinned) return;

      const now = performance.now();
      const locked =
        lockedAt > 0 &&
        (now - lockedAt < MIN_LOCK_MS || now - lastWheelAt < WHEEL_IDLE_MS);
      lastWheelAt = now;
      // 넘기는 중이면(관성 포함) 끝 단계여도 막는다. 안 그러면 마지막 단계에 닿자마자 관성으로 소개를 지나쳐 버린다
      if (locked) {
        event.preventDefault();
        return;
      }
      lockedAt = 0;

      const current = stepRef.current;
      const next = current + Math.sign(event.deltaY);
      if (next < 0 || next >= total) return;
      event.preventDefault();
      lockedAt = now;
      goToRef.current(next);
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    return () => window.removeEventListener('wheel', onWheel);
  }, [trackRef, total]);

  useEffect(() => {
    if (!window.matchMedia('(pointer: coarse)').matches) return;
    const root = document.documentElement;
    root.style.scrollSnapType = 'y proximity';
    return () => {
      root.style.scrollSnapType = '';
    };
  }, []);
}
