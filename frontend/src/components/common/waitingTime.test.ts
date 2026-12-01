import { describe, expect, it } from 'vitest';
import {
  formatSeconds,
  waitingTimeSpoken,
  waitingTimeText,
} from './waitingTime';

describe('formatSeconds', () => {
  it.each([
    [0, '0초'],
    [18.7, '18초'],
    [59, '59초'],
    [60, '1분'],
    [65, '1분 5초'],
    [-3, '0초'],
  ])('%s초 → %s', (input, expected) => {
    expect(formatSeconds(input)).toBe(expected);
  });
});

describe('waitingTimeText', () => {
  it('보통 시간이 없으면 걸린 시간만 보여 준다', () => {
    expect(waitingTimeText(18)).toBe('18초 지났어요');
  });

  it('보통 시간 안이면 범위와 걸린 시간을 함께 보여 준다', () => {
    expect(waitingTimeText(18, [20, 40])).toBe(
      '보통 20~40초 걸려요 · 18초 지났어요',
    );
    expect(waitingTimeText(40, [20, 40])).toBe(
      '보통 20~40초 걸려요 · 40초 지났어요',
    );
    expect(waitingTimeText(40.9, [20, 40])).toBe(
      '보통 20~40초 걸려요 · 40초 지났어요',
    );
  });

  it('1분이 넘으면 분 단위로 보여 준다', () => {
    expect(waitingTimeText(65)).toBe('1분 5초 지났어요');
    expect(waitingTimeText(120, [20, 40])).toBe(
      '평소보다 오래 걸리고 있어요 · 2분 지났어요',
    );
  });

  it('보통 시간을 넘기면 오래 걸린다고 알린다', () => {
    expect(waitingTimeText(41, [20, 40])).toBe(
      '평소보다 오래 걸리고 있어요 · 41초 지났어요',
    );
  });
});

describe('waitingTimeSpoken', () => {
  it('숫자가 매초 바뀌지 않아 화면 낭독기가 한 번만 읽는다', () => {
    expect(waitingTimeSpoken(3, [20, 40])).toBe(
      waitingTimeSpoken(30, [20, 40]),
    );
    expect(waitingTimeSpoken(41, [20, 40])).toBe(
      '평소보다 오래 걸리고 있어요.',
    );
    expect(waitingTimeSpoken(10)).toBe('');
  });
});
