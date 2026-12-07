// 과목 시험 날짜('yyyy-MM-dd', 서버 LocalDate) 다루기. 날짜만 비교하므로 내 컴퓨터 시간대의 오늘을 쓴다

// Date를 'yyyy-MM-dd'로 (내 컴퓨터 시간대)
export function toDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

const DATE_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;

// 시험까지 남은 날 수. 오늘이면 0, 지났으면 음수, 날짜가 없거나 형식이 틀리면 null
export function daysUntil(
  examDate: string | null,
  today: Date = new Date(),
): number | null {
  const match = examDate ? DATE_KEY.exec(examDate) : null;
  if (!match) return null;
  // 두 날짜 모두 그날 정오(UTC)로 맞춰 일광 절약 시간에도 하루가 23·25시간이 되지 않게 한다
  const exam = Date.UTC(+match[1], +match[2] - 1, +match[3], 12);
  const now = Date.UTC(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
    12,
  );
  return Math.round((exam - now) / 86_400_000);
}

// 화면 표시: 'D-4', 오늘이면 'D-DAY'. 지났거나 날짜가 없으면 null(표시하지 않는다)
export function formatDday(days: number | null): string | null {
  if (days === null || days < 0) return null;
  return days === 0 ? 'D-DAY' : `D-${days}`;
}
