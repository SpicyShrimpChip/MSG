import { useEffect, type RefObject } from 'react';

// 화면 위에 붙은 묶음(체험 띠 + 상단바)의 높이를 재서 CSS 변수 --sticky-offset에 넣는다.
// index.css의 html scroll-padding-top이 이 값을 읽어, 키보드 포커스·앵커 이동 때 요소가 묶음 밑에 숨지 않게 한다.
// offsetHeight는 transform으로 숨긴 상단바도 자리 높이 그대로라, 다시 나타나도 가리지 않는다.
// 상단바가 숨어도 남는 체험 띠 높이(묶음에서 맨 아래 상단바를 뺀 값)는 --banner-offset에 따로 넣는다(메인 소개 고정 무대의 위 여백)
export function useStickyOffset(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const root = document.documentElement;
    const update = () => {
      const header = element.lastElementChild as HTMLElement | null;
      const banner = element.offsetHeight - (header?.offsetHeight ?? 0);
      root.style.setProperty('--sticky-offset', `${element.offsetHeight}px`);
      root.style.setProperty('--banner-offset', `${banner}px`);
    };
    update();
    // 체험 띠가 생기거나 사라질 때, 창 폭이 바뀌어 상단바 높이가 달라질 때 다시 잰다
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--sticky-offset');
      root.style.removeProperty('--banner-offset');
    };
  }, [ref]);
}
