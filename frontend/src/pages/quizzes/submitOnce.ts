import { ApiError } from '@/api';
import type { QuizAnswer, QuizResult } from '@/types';

// 제출 응답을 못 받은 경우(시간 초과·연결 끊김·프록시 504). 서버는 제출을 먼저 저장하고 채점하므로
// 이미 들어갔을 수 있다. 서버가 응답한 오류(4xx·5xx)는 status가 있다
export function isUncertainFailure(error: unknown): boolean {
  return error instanceof ApiError && error.status === undefined;
}

// 가장 최근 제출이 방금 보낸 답과 같은지. 제출 시각은 기기 시계와 다를 수 있어 답으로 비교한다
// (서버는 글 답의 앞뒤 공백을 빼고 저장한다. 같은 답을 두 번 낸 것과 구별되지 않지만 결과는 같다)
export function isSameSubmission(
  result: QuizResult,
  answers: QuizAnswer[],
): boolean {
  const sent = new Map(answers.map((answer) => [answer.questionId, answer]));
  return result.results.every((item) => {
    const answer = sent.get(item.questionId);
    if (item.type === 'multiple_choice') {
      return item.choiceIndex === (answer?.choiceIndex ?? -1);
    }
    return (item.textAnswer ?? '') === (answer?.text?.trim() ?? '');
  });
}

interface Deps {
  submit: (quizId: number, answers: QuizAnswer[]) => Promise<QuizResult>;
  latest: (quizId: number) => Promise<QuizResult | null>;
}

async function findSubmitted(
  quizId: number,
  answers: QuizAnswer[],
  latest: Deps['latest'],
): Promise<QuizResult | null> {
  try {
    const last = await latest(quizId);
    return last && isSameSubmission(last, answers) ? last : null;
  } catch {
    return null;
  }
}

/**
 * 같은 답을 두 번 채점하지 않게 제출한다(AI 채점 한도도 두 번 쓰지 않게).
 * 응답을 못 받으면 최근 제출을 확인해 이미 들어갔으면 그 결과를 쓴다. 확인도 못 했으면(연결이 계속 끊김)
 * 다음 제출 직전에 먼저 확인한다(checkFirst). 폰 화면이 꺼져 요청이 끊긴 뒤 다시 제출하는 경우다
 */
export async function submitOnce(
  quizId: number,
  answers: QuizAnswer[],
  checkFirst: boolean,
  { submit, latest }: Deps,
): Promise<QuizResult> {
  if (checkFirst) {
    const submitted = await findSubmitted(quizId, answers, latest);
    if (submitted) return submitted;
  }
  try {
    return await submit(quizId, answers);
  } catch (error) {
    if (isUncertainFailure(error)) {
      const submitted = await findSubmitted(quizId, answers, latest);
      if (submitted) return submitted;
    }
    throw error;
  }
}
