// AI 대기 상자(AiWaiting)에 붙이는 "걸린 시간" 줄.
// 서버가 지금 어느 단계인지 알려 주지 않으므로 단계 이름이나 퍼센트는 만들지 않고, 화면이 직접 센 시간만 보여 준다.

// 기능별로 보통 걸리는 시간(초). 2026-12-01 로컬 시험(운영과 같은 모델, 자료 하나, 모델마다 3번)에서 잰 값을
// 넉넉히 반올림했다. 운영 익명 통계(AI 호출 소요 시간)가 쌓이면 그 값으로 고친다. 재 보지 않은 기능(채점·대화 분석)은 넣지 않는다
export const EXPECTED_SECONDS = {
  quiz: [20, 40],
  summary: [20, 40],
  concepts: [5, 15],
  conceptNote: [10, 20],
} as const satisfies Record<string, readonly [number, number]>;

export type ExpectedSeconds = readonly [number, number];

// 18 → "18초", 65 → "1분 5초", 120 → "2분"
export function formatSeconds(total: number): string {
  const seconds = Math.max(0, Math.floor(total));
  if (seconds < 60) return `${seconds}초`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return rest === 0 ? `${minutes}분` : `${minutes}분 ${rest}초`;
}

// 화면에 보이는 한 줄. 1초마다 바뀐다.
// 화면에 보이는 초(내림)로 비교한다("40초 지났어요"인데 넘었다고 하지 않게)
export function waitingTimeText(
  elapsed: number,
  expected?: ExpectedSeconds,
): string {
  const now = `${formatSeconds(elapsed)} 지났어요`;
  if (!expected) return now;
  const [min, max] = expected;
  if (Math.floor(elapsed) > max) return `평소보다 오래 걸리고 있어요 · ${now}`;
  return `보통 ${min}~${max}초 걸려요 · ${now}`;
}

// 화면 낭독기용 문구. 매초 읽지 않도록 숫자를 빼고, 보통 시간을 넘길 때 한 번만 바뀐다
export function waitingTimeSpoken(
  elapsed: number,
  expected?: ExpectedSeconds,
): string {
  if (!expected) return '';
  const [min, max] = expected;
  if (Math.floor(elapsed) > max) return '평소보다 오래 걸리고 있어요.';
  return `보통 ${min}~${max}초 걸려요.`;
}
