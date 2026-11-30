import { describe, expect, it } from 'vitest';
import { buildMaskReport, splitList } from './maskReport';

// 값은 모두 지어낸 것이다
describe('buildMaskReport', () => {
  it('가린 곳마다 종류를 글 순서로 붙이고 가린 글로 키워드를 다시 찾는다', () => {
    const report = buildMaskReport(
      '김민준입니다. 메일 test@example.com, 계좌 110-123-456789. TCP 질문이요',
      'TCP, 민준',
      '김민준',
    );
    expect(report.masked).not.toContain('test@example.com');
    expect(report.spots.map((spot) => spot.kind)).toEqual([
      'name',
      'email',
      'account',
    ]);
    expect(report.matchedBefore).toEqual(['TCP', '민준']);
    // 이름을 가리면 이름이 든 키워드는 서버 분석에서 찾지 못한다
    expect(report.matchedAfter).toEqual(['TCP']);
  });

  it('쉼표와 줄바꿈으로 나누고 빈 값은 뺀다', () => {
    expect(splitList(' TCP ,\nUDP,, ')).toEqual(['TCP', 'UDP']);
  });
});
