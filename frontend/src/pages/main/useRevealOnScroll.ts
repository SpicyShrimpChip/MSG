import { useEffect, type RefObject } from 'react';

// 구역([data-area])이 화면에 30% 들어오면 data-play를 붙여 움직임을 한 번 재생한다(landing-motion.css).
export function useRevealOnScroll(
  rootRef: RefObject<HTMLElement | null>,
  enabled: boolean,
) {
  useEffect(() => {
    const root = rootRef.current;
    if (!enabled || !root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          // 스크롤 연동 구역은 useScrollScrub이 재생 시점을 정한다
          if (!entry.isIntersecting || entry.target.hasAttribute('data-scrub'))
            continue;
          entry.target.setAttribute('data-play', '');
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.3 },
    );
    root
      .querySelectorAll('[data-area]')
      .forEach((area) => observer.observe(area));
    return () => observer.disconnect();
  }, [rootRef, enabled]);
}
