import { describe, expect, it } from 'vitest';
import { compactLocations } from './sourceLocations';

describe('compactLocations', () => {
  it('이어진 쪽 번호를 묶는다', () => {
    expect(compactLocations(['p. 1', 'p. 2', 'p. 3', 'p. 5'])).toBe(
      'p. 1–3, p. 5',
    );
  });

  it('이름이 다르면 따로 묶고 번호 없는 위치는 그대로 둔다', () => {
    expect(
      compactLocations(['슬라이드 3', '슬라이드 4', 'p. 4', '머리말']),
    ).toBe('슬라이드 3–4, p. 4, 머리말');
  });

  it('하나뿐이거나 비어 있으면', () => {
    expect(compactLocations(['p. 7'])).toBe('p. 7');
    expect(compactLocations([])).toBe('');
  });
});
