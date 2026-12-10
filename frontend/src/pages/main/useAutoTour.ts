import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from 'react';
import { detailEnd } from './detailEnd';
import { tabPositionY } from './studyTabs';

// 다음 구역까지 넘어가는 시간. 천천히 출발해 천천히 선다(카메라가 컷을 넘기듯)
const MOVE_MS = 1100;
// 구역에 선 뒤 카드 안 세부(말풍선, 형광펜, 판단 칸)를 시계로 재생하는 속도: --dt(초 단위)를 1초에 이만큼 올린다
const DETAIL_RATE = 1.25;
// 세부가 다 나온 뒤 머무는 시간
const HOLD_MS = 1500;
// 구역에 설 때 제목 위끝이 화면 위에서 이 비율에 오게 한다(제목과 카드가 한 화면에 다 들어오는 자리)
const SETTLE_AT = 0.14;
// 마지막 구역(오늘 뭐부터 하지?)을 끝까지 내리는 시간
const END_MS = 3200;
// 탭이 있는 구역(바로 공부)에서 탭 하나를 지나는 시간. 이 동안 일정한 속도로 내려 탭 아래 막대가 재생바처럼 고르게 찬다
const TAB_MS = 3600;

const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

// 문서 맨 위에서 요소 위끝까지(px). 스크롤 연동이 구역에 transform을 걸어도 흔들리지 않게 offsetTop으로 잰다
function pageTop(element: HTMLElement) {
  let top = 0;
  let node: HTMLElement | null = element;
  while (node) {
    top += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return top;
}

// "자동으로 둘러보기": 첫 화면 아래 구역을 하나씩 넘기며 보여 준다(넓은 화면, 동작 줄이기 꺼짐에서만).
// - 구역 사이는 MOVE_MS 동안 곡선으로 스크롤한다. 제목·카드는 손으로 내릴 때처럼 스크롤 위치로 들어온다(useScrollScrub)
// - 구역에 서면 스크롤은 멈추고 세부를 시계로 재생한다(.landing에 data-tour, --dt를 여기서 넣는다). 곡선은 landing-motion.css
// - 사용자가 휠·터치·키보드·클릭으로 움직이면 바로 멈추고 손으로 내리는 모드로 돌아간다. 화면 크기가 바뀌어도 멈춘다
// - 중간에 멈추면 paused가 켜져 "이어서 둘러보기"를 보여 줄 수 있다. 다시 시작하면 지금 화면 아래 구역부터 이어 간다.
//   끝까지 다 보면 paused는 꺼진다. restart는 맨 위로 올라가 첫 구역부터 다시 보여 준다
export function useAutoTour(
  rootRef: RefObject<HTMLElement | null>,
  enabled: boolean,
) {
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const cancelRef = useRef<(() => void) | null>(null);

  const stop = useCallback(() => {
    cancelRef.current?.();
  }, []);

  const start = useCallback(
    (options?: { fromTop?: boolean }) => {
      const root = rootRef.current;
      if (!root || !enabled) return;
      cancelRef.current?.();
      if (options?.fromTop) window.scrollTo({ top: 0, behavior: 'instant' });

      let cancelled = false;
      let frame = 0;
      let timer = 0;
      const sections = [
        ...root.querySelectorAll<HTMLElement>(':scope .w > .sec'),
      ];
      const end = root.querySelector<HTMLElement>('[data-area="end"]');

      const settleY = (section: HTMLElement) =>
        pageTop(section) +
        (parseFloat(getComputedStyle(section).paddingTop) || 0) -
        window.innerHeight * SETTLE_AT;

      // 정해진 시간 동안 0→1을 곡선 없이 넘겨 준다. 멈추면 끝까지 가지 않고 그 자리에서 끝난다
      const animate = (duration: number, step: (t: number) => void) =>
        new Promise<void>((resolve) => {
          const begin = performance.now();
          const tick = (now: number) => {
            if (cancelled) return resolve();
            const t = Math.min(1, (now - begin) / duration);
            step(t);
            if (t < 1) frame = window.requestAnimationFrame(tick);
            else resolve();
          };
          frame = window.requestAnimationFrame(tick);
        });
      const wait = (ms: number) =>
        new Promise<void>((resolve) => {
          timer = window.setTimeout(resolve, ms);
        });
      const scrollTo = (target: number, duration: number) => {
        const from = window.scrollY;
        return animate(duration, (t) =>
          window.scrollTo({
            top: from + (target - from) * easeInOut(t),
            behavior: 'instant',
          }),
        );
      };

      const finish = (completed: boolean) => {
        if (cancelled) return;
        cancelled = true;
        window.cancelAnimationFrame(frame);
        window.clearTimeout(timer);
        window.removeEventListener('wheel', interrupt);
        window.removeEventListener('touchstart', interrupt);
        window.removeEventListener('keydown', interrupt);
        window.removeEventListener('pointerdown', interrupt);
        window.removeEventListener('resize', interrupt);
        root.removeAttribute('data-tour');
        cancelRef.current = null;
        setPlaying(false);
        setPaused(!completed);
        // 손으로 내리는 모드로 돌아가 세부 시간선을 지금 스크롤 위치에 다시 맞춘다
        window.dispatchEvent(new Event('scroll'));
      };
      // 멈추기 버튼을 누른 키·클릭은 여기서 멈추지 않고 버튼의 click(stop)에 맡긴다.
      // 여기서 먼저 멈추면 버튼이 "이어서 둘러보기"로 바뀐 뒤 같은 click이 그 버튼에 닿아 바로 다시 시작할 수 있다
      // 둘러보는 동안 포커스는 멈추기 버튼에 있으므로, 키는 버튼을 누르는 Enter·스페이스만 버튼에 맡긴다
      const interrupt = (event: Event) => {
        const onStop = (event.target as Element | null)?.closest?.(
          '.tour-stop',
        );
        const pressKey =
          event instanceof KeyboardEvent &&
          (event.key === 'Enter' || event.key === ' ');
        if (onStop && (event.type !== 'keydown' || pressKey)) return;
        finish(false);
      };
      cancelRef.current = () => finish(false);

      root.setAttribute('data-tour', '');
      setPlaying(true);
      setPaused(false);
      // 누른 키·클릭이 바로 멈춤으로 잡히지 않게 다음 프레임부터 듣는다
      frame = window.requestAnimationFrame(() => {
        if (cancelled) return;
        window.addEventListener('wheel', interrupt, { passive: true });
        window.addEventListener('touchstart', interrupt, { passive: true });
        window.addEventListener('keydown', interrupt);
        window.addEventListener('pointerdown', interrupt);
        window.addEventListener('resize', interrupt);
      });

      const run = async () => {
        // 이미 지나간 구역은 건너뛰고, 지금 화면 아래에 있는 구역부터 보여 준다
        const first = sections.findIndex(
          (section) => settleY(section) > window.scrollY + 4,
        );
        for (const section of first < 0 ? [] : sections.slice(first)) {
          if (cancelled) return;
          section.style.setProperty('--dt', '0');
          // 탭을 스크롤로 넘기는 구역(StudyHere의 data-tabs)은 붙박이는 자리에 선다
          const tabs = Number(section.dataset.tabs) || 0;
          await scrollTo(
            tabs ? tabPositionY(section, 0) : settleY(section),
            MOVE_MS,
          );
          if (cancelled) return;
          const total = detailEnd(section);
          await animate((total / DETAIL_RATE) * 1000, (t) =>
            section.style.setProperty('--dt', (t * total).toFixed(3)),
          );
          if (cancelled) return;
          if (!tabs) {
            await wait(HOLD_MS);
            continue;
          }
          // 탭 구역은 서서 기다리지 않고 끝까지 일정한 속도로 내린다. 탭마다 막대가 0부터 끝까지 차고,
          // 다음 탭에 들어서면 그 패널의 세부(퀴즈 보기, 챗봇 말풍선)가 앞부분에서 나온다(StudyHere)
          const from = tabPositionY(section, 0);
          const to = tabPositionY(section, tabs);
          await animate(tabs * TAB_MS, (t) =>
            window.scrollTo({
              top: from + (to - from) * t,
              behavior: 'instant',
            }),
          );
        }
        if (cancelled) return;
        if (end) {
          const bottom = pageTop(end) + end.offsetHeight - window.innerHeight;
          await scrollTo(bottom, END_MS);
        }
        finish(true);
      };
      void run();
    },
    [rootRef, enabled],
  );
  const restart = useCallback(() => start({ fromTop: true }), [start]);

  // 조건이 바뀌거나(좁은 화면, 동작 줄이기) 화면을 떠나면 멈춘다
  useEffect(() => {
    if (!enabled) cancelRef.current?.();
    return () => cancelRef.current?.();
  }, [enabled]);

  return { playing, paused, start, restart, stop };
}
