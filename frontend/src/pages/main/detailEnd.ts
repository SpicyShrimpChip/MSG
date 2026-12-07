// 세부 조각의 기본 길이(--dur가 없을 때, landing-motion.css와 같은 값)
const DEFAULT_DUR = 0.45;

// 요소 안 세부가 다 끝나는 시각(--dt 값). useScrollScrub이 조각마다 넣은 --dd에 길이(--dur)를 더한 것 중 가장 늦은 것.
// skipHidden이면 탭 패널처럼 감춘(inert) 조각은 기다리지 않는다
export function detailEnd(container: HTMLElement, skipHidden = true) {
  let end = 0;
  for (const element of container.querySelectorAll<HTMLElement>(
    '[style*="--dd"]',
  )) {
    if (skipHidden && element.closest('[inert]')) continue;
    const start = parseFloat(element.style.getPropertyValue('--dd')) || 0;
    const duration =
      parseFloat(getComputedStyle(element).getPropertyValue('--dur')) ||
      DEFAULT_DUR;
    end = Math.max(end, start + duration);
  }
  return end;
}
