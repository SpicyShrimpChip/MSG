// 넓은 화면에서 "바로 공부" 탭(요약 → 퀴즈 → 챗봇)을 스크롤로 넘기는 값과 위치 계산. StudyHere와 useAutoTour가 같이 쓴다.
// 구역이 화면에 붙박인(.sp-stick, sticky) 뒤 더 내린 양으로 탭을 고른다

// 탭 하나에 스크롤할 양(화면 높이 대비)
export const TAB_SPAN = 0.55;
// 탭에 들어선 뒤 그 패널의 세부(퀴즈 보기, 챗봇 말풍선)가 다 나오기까지 스크롤할 양(탭 구간 대비)
export const TAB_BUILD = 0.5;

// 구역이 붙박인 뒤 더 내린 양(px, 붙기 전이면 음수). 스크롤 위치에 정비례한다
export function stuckScroll(section: HTMLElement) {
  const stick = section.querySelector<HTMLElement>('.sp-stick');
  if (!stick) return 0;
  const stickTop = parseFloat(getComputedStyle(stick).top) || 0;
  const paddingTop = parseFloat(getComputedStyle(section).paddingTop) || 0;
  return stickTop - (section.getBoundingClientRect().top + paddingTop);
}

// 탭 진행 위치(0 = 붙박이는 자리, 1 = 둘째 탭 시작 … 탭 수 = 다 넘긴 자리)에 해당하는 문서 스크롤 위치
export function tabPositionY(section: HTMLElement, position: number) {
  const span = window.innerHeight * TAB_SPAN;
  return window.scrollY + position * span - stuckScroll(section);
}

// index번째 탭의 패널이 다 나온 자리(문서 스크롤 위치). 첫 탭(요약)은 붙박이는 자리
export function tabScrollY(section: HTMLElement, index: number) {
  return tabPositionY(section, index === 0 ? 0 : index + TAB_BUILD);
}
