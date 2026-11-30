import { describe, expect, it, vi } from 'vitest';
import { ApiError, TIMEOUT_MESSAGE } from '@/api';
import type { QuizAnswer, QuizResult, QuizResultItem } from '@/types';
import { isSameSubmission, submitOnce } from './submitOnce';

const item = (
  questionId: number,
  type: QuizResultItem['type'],
  choiceIndex: number,
  textAnswer: string | null,
) => ({ questionId, type, choiceIndex, textAnswer }) as QuizResultItem;

const result = (submissionId: number, items: QuizResultItem[]) =>
  ({ submissionId, results: items }) as QuizResult;

const answers: QuizAnswer[] = [
  { questionId: 1, choiceIndex: 2 },
  { questionId: 2, text: ' 스케줄링 ' },
];
// 3번(서술형)은 비워 두었다
const saved = result(7, [
  item(1, 'multiple_choice', 2, null),
  item(2, 'short_answer', -1, '스케줄링'),
  item(3, 'essay', -1, null),
]);

describe('isSameSubmission', () => {
  it('보낸 답과 저장된 답이 같으면 같은 제출로 본다(글은 앞뒤 공백을 빼고)', () => {
    expect(isSameSubmission(saved, answers)).toBe(true);
  });

  it('답이 하나라도 다르면 다른 제출이다', () => {
    expect(
      isSameSubmission(saved, [
        { questionId: 1, choiceIndex: 1 },
        { questionId: 2, text: '스케줄링' },
      ]),
    ).toBe(false);
    expect(
      isSameSubmission(saved, [...answers, { questionId: 3, text: '새 답' }]),
    ).toBe(false);
  });
});

describe('submitOnce', () => {
  const timeout = () => new ApiError(TIMEOUT_MESSAGE);

  it('응답을 못 받았는데 이미 저장됐으면 다시 보내지 않고 그 결과를 쓴다', async () => {
    const submit = vi.fn().mockRejectedValue(timeout());
    const latest = vi.fn().mockResolvedValue(saved);
    await expect(
      submitOnce(1, answers, false, { submit, latest }),
    ).resolves.toBe(saved);
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it('저장된 것이 다른 제출이면 원래 오류를 그대로 낸다', async () => {
    const error = timeout();
    const submit = vi.fn().mockRejectedValue(error);
    const older = result(6, [item(1, 'multiple_choice', 0, null)]);
    const latest = vi.fn().mockResolvedValue(older);
    await expect(
      submitOnce(1, answers, false, { submit, latest }),
    ).rejects.toBe(error);
  });

  it('서버가 응답한 오류(429 등)는 확인하지 않는다', async () => {
    const error = new ApiError('한도', 429);
    const submit = vi.fn().mockRejectedValue(error);
    const latest = vi.fn();
    await expect(
      submitOnce(1, answers, false, { submit, latest }),
    ).rejects.toBe(error);
    expect(latest).not.toHaveBeenCalled();
  });

  it('지난번에 확인도 못 했으면 다시 제출하기 전에 먼저 확인한다', async () => {
    const submit = vi.fn();
    const latest = vi.fn().mockResolvedValue(saved);
    await expect(
      submitOnce(1, answers, true, { submit, latest }),
    ).resolves.toBe(saved);
    expect(submit).not.toHaveBeenCalled();
  });

  it('먼저 확인했는데 없으면 제출한다', async () => {
    const fresh = result(8, []);
    const submit = vi.fn().mockResolvedValue(fresh);
    const latest = vi.fn().mockRejectedValue(new Error('offline'));
    await expect(
      submitOnce(1, answers, true, { submit, latest }),
    ).resolves.toBe(fresh);
  });
});
