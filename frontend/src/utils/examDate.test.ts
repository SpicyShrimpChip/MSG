import { describe, expect, it } from 'vitest';
import { daysUntil, formatDday, toDateKey } from './examDate';

const today = new Date(2026, 11, 7, 23, 30);

describe('daysUntil', () => {
  it('오늘 기준 남은 날 수를 센다', () => {
    expect(daysUntil('2026-12-11', today)).toBe(4);
    expect(daysUntil('2026-12-07', today)).toBe(0);
    expect(daysUntil('2026-12-01', today)).toBe(-6);
    expect(daysUntil('2027-01-01', today)).toBe(25);
  });

  it('날짜가 없거나 형식이 틀리면 null', () => {
    expect(daysUntil(null, today)).toBeNull();
    expect(daysUntil('', today)).toBeNull();
    expect(daysUntil('12월 11일', today)).toBeNull();
  });
});

describe('formatDday', () => {
  it('남은 날은 D-n, 오늘은 D-DAY, 지난 날은 숨긴다', () => {
    expect(formatDday(4)).toBe('D-4');
    expect(formatDday(0)).toBe('D-DAY');
    expect(formatDday(-1)).toBeNull();
    expect(formatDday(null)).toBeNull();
  });
});

describe('toDateKey', () => {
  it('내 시간대 날짜로 yyyy-MM-dd를 만든다', () => {
    expect(toDateKey(new Date(2026, 0, 5, 0, 10))).toBe('2026-01-05');
  });
});
