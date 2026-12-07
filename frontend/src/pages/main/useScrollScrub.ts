import { useEffect, type RefObject } from 'react';

// 들어오기를 시작하는 자리: 제목 위끝이 화면 위에서 이 비율(85%)에 닿을 때. 화면 맨 아래에 갓 나타났을 때가 아니라
// 눈이 가기 시작할 때 움직이게 한다
const ENTER_START = 0.85;
// 다 들어오기까지 스크롤할 양(화면 높이 대비). 85%에서 시작해 제목이 화면 가운데(40%)쯤 오면 덩어리가 모두 자리 잡는다
const ENTER_SPAN = 0.45;
// 나가는 구역이 옅어지기 시작하는 자리(구역 아래끝이 화면 위에서 이 비율에 닿을 때부터)
const EXIT_START = 0.4;
// 카드 안 세부(말풍선, 형광펜, 막대, 판단 칸)는 덩어리가 거의 자리 잡은 뒤(--in이 DETAIL_START) 더 내린 만큼 나온다.
// DETAIL_START~DETAIL_END(제목이 화면 맨 위쯤 올 때)를 시간 재생의 0~DETAIL_SECONDS초에 맞춘다
const DETAIL_START = 0.7;
const DETAIL_END = 1.8;
// 형광펜·막힌 곳 밑줄은 시간 재생(0.6~0.7초)보다 길게 MARK_SPAN만큼 스크롤해야 다 칠해진다. 그동안 뒤 조각은 기다린다(그만큼 늦춘다)
const MARK_SPAN = 1.8;
const MARK_EXTRA = MARK_SPAN - 0.7;
const DETAIL_SECONDS = 2.6 + MARK_EXTRA;
const MARK_ITEMS = 'mark, .msgs .hit u';
// 스크롤에 묶을 세부 조각. 시간 재생(landing-motion.css의 data-play)과 같은 목록이다
const DETAIL_ITEMS = [
  '.chip',
  '.focus h3',
  '.quote',
  '.nx',
  '.talk .row',
  '.msgs > li',
  '.tq',
  '.cl li',
  '.jout li',
  '.zone li',
  '.sp-tabs button',
  '.sum > *',
  '.src',
  '.cite',
  '.ch span',
  '.ln',
  '.models li',
  '.pop',
  '.tc > li',
  '.qz span',
  'mark',
  '.msgs .hit u',
  '.seg i.f',
  '.jc',
  '.jout',
  '.imp-check',
  '.imp-line .msk',
  '.imp-recv',
].join(', ');

const seconds = (style: CSSStyleDeclaration, name: string, fallback = 0) => {
  const value = parseFloat(style.getPropertyValue(name));
  return Number.isNaN(value) ? fallback : value;
};

// 조각이 나오는 시각(초). 시간 재생과 같은 값을 CSS에서 읽는다(--d, 막대는 --d + --seg + --k, 밑줄·여정 선은 고정 값)
function detailDelay(element: Element) {
  const style = getComputedStyle(element);
  if (element.matches('.msgs .hit u')) return 1.4;
  // 두 갈래 연결선은 카드가 자리 잡자마자 그리기 시작한다(시간 재생은 0.6초)
  if (element.matches('.jc')) return 0.2;
  // 여정의 한 길 선(첫 단계 --d와 같은 시각에 그리기 시작한다)
  if (element.matches('.jout')) return 1.2;
  const delay = seconds(style, '--d');
  if (element.matches('.seg i.f'))
    return delay + seconds(style, '--seg', 0.35) + seconds(style, '--k');
  return delay;
}
// 구역 안에서 따로 움직이는 덩어리: 제목 묶음, 좌우 두 칸, 세 AI 판단, 근거 카드, 시작 카드, 개인정보 영역·화살표, 탭 목록·패널, 아래 줄
const SCRUB_ITEMS = [
  ':scope > .head',
  ':scope > .sp-stick > .head',
  ':scope > .two > *',
  ':scope > .tri',
  ':scope > .know',
  '.jin > *',
  '.zones > *',
  '.sp > *',
  ':scope > .zfoot',
  ':scope > .ex',
  ':scope > .sp-stick > .ex',
].join(', ');

// 첫 화면 아래 구역(.w 바로 아래 .sec)을 스크롤한 만큼만 움직인다(휠을 가로채지 않는다).
// - 들어올 때: 구역 안 덩어리가 차례로 제자리를 찾아온다(--in, 0~1.5). 제목은 크게 시작해 줄고,
//   카드는 좌우에서 미끄러지거나 뒤로 눕혀진 채 올라와 선다. 여정 선은 내린 만큼 그려진다
// - 그 뒤 더 내리면 카드 안 세부(말풍선, 형광펜, 막대, 판단 칸)가 시간 재생과 같은 순서로 나온다(--dt, 조각마다 --dd)
// - 나갈 때: 구역 전체가 위로 밀려나며 작아지고 옅어진다(--out, 0~1). 지금 보는 구역 하나만 또렷하게
// 값만 넣고 모양은 landing-motion.css의 [data-scrub]이 정한다. 대부분 위치·투명도만 바꾸고, 다시 그리는 건 형광펜·밑줄·선 정도다.
// 이 구역들은 시간 재생(data-play)을 쓰지 않는다
export function useScrollScrub(
  rootRef: RefObject<HTMLElement | null>,
  enabled: boolean,
) {
  useEffect(() => {
    const root = rootRef.current;
    if (!enabled || !root) return;
    const sections = [
      ...root.querySelectorAll<HTMLElement>(':scope .w > .sec'),
    ];
    const items: HTMLElement[] = [];
    const details: HTMLElement[] = [];
    for (const section of sections) {
      section.setAttribute('data-scrub', '');
      // 따로 움직일 덩어리(문서 순서대로 차례를 매긴다). 방향·기울기는 landing-motion.css에서 덩어리마다 정한다
      const parts = [...section.querySelectorAll<HTMLElement>(SCRUB_ITEMS)];
      parts.forEach((part, index) => {
        part.setAttribute('data-si', '');
        part.style.setProperty('--si', String(index));
        items.push(part);
      });
      const pieces = [
        ...section.querySelectorAll<HTMLElement>(DETAIL_ITEMS),
      ].map((detail) => ({ detail, delay: detailDelay(detail) }));
      // 구역의 첫 형광펜·밑줄보다 늦게 나오는 조각은 다 칠해질 때까지 미룬다
      const marks = pieces.filter(({ detail }) => detail.matches(MARK_ITEMS));
      const markAt = marks.length
        ? Math.min(...marks.map(({ delay }) => delay))
        : Infinity;
      // 감춘 탭 패널(퀴즈·챗봇)은 자기 탭에서 따로 재생하므로(StudyHere) 요약의 형광펜을 기다리지 않는다
      for (const { detail, delay } of pieces) {
        const shifted =
          delay > markAt &&
          !detail.matches(MARK_ITEMS) &&
          !detail.closest('[inert]')
            ? delay + MARK_EXTRA
            : delay;
        detail.style.setProperty('--dd', shifted.toFixed(2));
        details.push(detail);
      }
    }

    // 위 여백은 화면 크기가 바뀔 때만 달라지므로 그때만 다시 잰다
    const paddings = new Map<HTMLElement, number>();
    const paddingTop = (section: HTMLElement) => {
      let value = paddings.get(section);
      if (value === undefined) {
        value = parseFloat(getComputedStyle(section).paddingTop) || 0;
        paddings.set(section, value);
      }
      return value;
    };

    let frame = 0;
    const update = () => {
      frame = 0;
      const height = window.innerHeight;
      for (const section of sections) {
        const rect = section.getBoundingClientRect();
        // 들어오기는 구역 위 여백이 아니라 첫 덩어리(제목)의 위치로 센다.
        // 제목 자신의 위치는 움직이는 중이라 재지 않고 구역 위끝 + 위 여백으로 구한다
        const enter =
          (height * ENTER_START - rect.top - paddingTop(section)) /
          (height * ENTER_SPAN);
        const exit =
          (height * EXIT_START - rect.bottom) / (height * EXIT_START);
        section.style.setProperty(
          '--in',
          Math.min(1.5, Math.max(0, enter)).toFixed(3),
        );
        // 자동 둘러보기(useAutoTour) 중에는 세부 시간선을 그쪽이 시계로 넣는다
        if (!root.hasAttribute('data-tour')) {
          const detail =
            ((enter - DETAIL_START) / (DETAIL_END - DETAIL_START)) *
            DETAIL_SECONDS;
          section.style.setProperty(
            '--dt',
            Math.min(DETAIL_SECONDS + 1, Math.max(0, detail)).toFixed(3),
          );
        }
        section.style.setProperty(
          '--out',
          Math.min(1, Math.max(0, exit)).toFixed(3),
        );
      }
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    const onResize = () => {
      paddings.clear();
      schedule();
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', onResize);
      for (const section of sections) {
        section.removeAttribute('data-scrub');
        // 스크롤 연동을 끄면(좁은 화면으로 바뀜) 내용이 숨은 채 남지 않게 다 보인 모습으로 둔다
        section.setAttribute('data-play', '');
        section.style.removeProperty('--in');
        section.style.removeProperty('--out');
        section.style.removeProperty('--dt');
      }
      for (const item of items) {
        item.removeAttribute('data-si');
        item.style.removeProperty('--si');
      }
      for (const detail of details) detail.style.removeProperty('--dd');
    };
  }, [rootRef, enabled]);
}
