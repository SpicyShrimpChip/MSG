import { describe, expect, it } from 'vitest';
import { MASK_LABELS } from '@/utils/conversation/mask';
import { EXAMPLE_MASKS } from './privacyExample';

describe('랜딩 개인정보 예시의 가린 표시', () => {
  it('앱의 대화 가져오기가 넣는 글자와 같다', () => {
    for (const [kind, label] of Object.entries(EXAMPLE_MASKS)) {
      expect(label).toBe(MASK_LABELS[kind as keyof typeof MASK_LABELS]);
    }
  });
});
