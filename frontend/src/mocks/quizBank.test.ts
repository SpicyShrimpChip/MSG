import { describe, expect, it } from 'vitest';
import type { QuizCreateInput } from '@/types';
import { QUIZ_BANK } from './quizBank';
import {
  MOCK_ESSAY_MESSAGE,
  MOCK_SHORT_ANSWER_MESSAGE,
  NO_EXAMPLE_QUIZ_MESSAGE,
  mockCreateAssessment,
  mockCreateQuiz,
  mockGetAssessmentComparison,
  mockSubmitQuiz,
} from './quizzes';
import { mockGetConceptStudies } from './study';

const input = (patch: Partial<QuizCreateInput>): QuizCreateInput => ({
  requestKey: 'test',
  courseId: 1,
  mode: 'self_development',
  questionTypes: ['multiple_choice'],
  questionCount: 3,
  difficulty: 'medium',
  ...patch,
});

const bankIds = (courseId: number) =>
  QUIZ_BANK[courseId].concepts.map((concept) => concept.conceptId);

// 문제 id → 은행에서 그 문제를 찾아 정답을 고른다 (테스트용)
function bankQuestion(text: string) {
  return Object.values(QUIZ_BANK)
    .flatMap((subject) => subject.concepts)
    .flatMap((concept) => concept.questions)
    .find((question) => question.text === text)!;
}

describe('체험 모드 예시 문제 은행', () => {
  it('개념마다 객관식 2·주관식 1·서술형 1이 있고 색채학 기초 5개·한국사 5개 개념이다', () => {
    expect(bankIds(1)).toHaveLength(5);
    expect(bankIds(2)).toHaveLength(5);
    for (const subject of Object.values(QUIZ_BANK)) {
      for (const concept of subject.concepts) {
        const count = (type: string) =>
          concept.questions.filter((question) => question.type === type).length;
        expect(count('multiple_choice')).toBe(2);
        expect(count('short_answer')).toBe(1);
        expect(count('essay')).toBe(1);
      }
    }
  });

  it('서술형 모범 답안은 예시 채점에서 모든 기준을 채운다', async () => {
    for (const [courseId, subject] of Object.entries(QUIZ_BANK)) {
      const quiz = await mockCreateQuiz(
        input({
          courseId: Number(courseId),
          questionTypes: ['essay'],
          questionCount: subject.concepts.length,
        }),
      );
      const result = await mockSubmitQuiz(
        quiz.id,
        quiz.questions.map((question) => ({
          questionId: question.id,
          text: bankQuestion(question.text).modelAnswer!,
        })),
      );
      for (const item of result.results) {
        expect(item.score, item.concepts[0].name).toBe(item.maxScore);
      }
    }
  });
});

describe('체험 모드 퀴즈 만들기', () => {
  it('두 예시 과목 모두 그 과목 개념의 문제만 내고 제목에 목업을 붙인다', async () => {
    for (const courseId of [1, 2]) {
      const quiz = await mockCreateQuiz(
        input({
          courseId,
          questionTypes: ['multiple_choice', 'short_answer', 'essay'],
          questionCount: 6,
        }),
      );
      expect(quiz.title).toContain('(체험 예시)');
      expect(quiz.generatedBy).toBeNull();
      expect(quiz.questions).toHaveLength(6);
      const result = await mockSubmitQuiz(quiz.id, []);
      for (const item of result.results) {
        for (const concept of item.concepts) {
          expect(bankIds(courseId)).toContain(concept.conceptId);
        }
      }
    }
  });

  it('고른 유형을 번갈아 요청한 개수만큼 내고, 고른 개념만 다룬다', async () => {
    const quiz = await mockCreateQuiz(
      input({
        courseId: 2,
        questionTypes: ['multiple_choice', 'short_answer'],
        questionCount: 4,
        concepts: ['균역법'],
      }),
    );
    expect(quiz.questions.map((question) => question.type)).toEqual([
      'multiple_choice',
      'short_answer',
      'multiple_choice',
    ]);
    const result = await mockSubmitQuiz(quiz.id, []);
    expect(
      new Set(
        result.results.flatMap((item) => item.concepts.map((c) => c.name)),
      ),
    ).toEqual(new Set(['균역법']));
  });

  it('예시 문제가 없는 과목은 이유를 알리고 만들지 않는다', async () => {
    await expect(mockCreateQuiz(input({ courseId: 99 }))).rejects.toThrow(
      NO_EXAMPLE_QUIZ_MESSAGE,
    );
  });
});

describe('체험 모드 채점', () => {
  it('주관식은 인정하는 답으로, 서술형은 핵심 낱말로 코드에서 채점하고 채점 대기는 없다', async () => {
    const quiz = await mockCreateQuiz(
      input({
        courseId: 1,
        questionTypes: ['short_answer', 'essay'],
        questionCount: 4,
        concepts: ['빛의 삼원색', '색의 삼원색'],
      }),
    );
    const answers = quiz.questions.map((question, index) => {
      const bank = bankQuestion(question.text);
      if (question.type === 'short_answer') {
        // 첫 주관식은 띄어쓰기만 다른 정답, 다음은 오답
        return {
          questionId: question.id,
          text: index === 0 ? ` ${bank.acceptedAnswers![0]} ` : '모르겠어요',
        };
      }
      // 첫 서술형은 모범 답안, 다음은 기준 하나만 채운 답
      return {
        questionId: question.id,
        text:
          index === 1
            ? bank.modelAnswer!
            : bank.rubric![0].groups.map((g) => g[0]).join(' '),
      };
    });
    const result = await mockSubmitQuiz(quiz.id, answers);
    expect(result.pendingCount).toBe(0);
    expect(
      result.results.every((item) => item.gradingStatus === 'graded'),
    ).toBe(true);
    expect(result.results.every((item) => item.aiCalledCount === 0)).toBe(true);

    const [rightShort, fullEssay, wrongShort, partEssay] = result.results;
    expect(rightShort.correct).toBe(true);
    expect(wrongShort.correct).toBe(false);
    expect(wrongShort.gradingMessage).toBe(MOCK_SHORT_ANSWER_MESSAGE);
    expect(fullEssay.score).toBe(fullEssay.maxScore);
    expect(fullEssay.rubric.every((row) => row.level === 'met')).toBe(true);
    expect(fullEssay.gradingMethod).toBe('match');
    expect(fullEssay.gradingMessage).toBe(MOCK_ESSAY_MESSAGE);
    expect(partEssay.score).toBeGreaterThan(0);
    expect(partEssay.score).toBeLessThan(partEssay.maxScore);

    // 결과의 개념별·유형별 요약도 채운다
    expect(result.assessment.byConcept.map((c) => c.name).sort()).toEqual([
      '빛의 삼원색',
      '색의 삼원색',
    ]);
    expect(result.assessment.byType.map((t) => t.type)).toEqual([
      'short_answer',
      'essay',
    ]);
  });
});

describe('체험 모드 확인 퀴즈', () => {
  it('만든 확인 퀴즈는 이어서 풀 수 있고, 제출하면 그 개념의 학습 상태에 반영된다', async () => {
    const studyOf = async () =>
      (await mockGetConceptStudies(1)).find(
        (s) => s.conceptId === 'achromatic',
      )!;
    expect((await studyOf()).latestCheck).toBeNull();

    const quiz = await mockCreateQuiz(
      input({
        courseId: 1,
        materialId: 1,
        checkConceptId: 'achromatic',
        questionTypes: ['multiple_choice'],
        questionCount: 2,
      }),
    );
    expect(quiz.title).toBe('무채색 확인 퀴즈 (체험 예시)');
    expect(quiz.checkTopic?.topicId).toBe('achromatic');
    expect((await studyOf()).openCheckQuizId).toBe(quiz.id);

    // 모두 맞히면 이해 확인
    await mockSubmitQuiz(
      quiz.id,
      quiz.questions.map((question) => ({
        questionId: question.id,
        choiceIndex: bankQuestion(question.text).answerIndex!,
      })),
    );
    const understood = await studyOf();
    expect(understood.status).toBe('understood');
    expect(understood.latestCheck).toMatchObject({
      quizId: quiz.id,
      score: 2,
      maxScore: 2,
    });
    expect(understood.openCheckQuizId).toBeNull();

    // 다시 풀어 모두 틀리면 복습 필요로 바뀌고 이전 결과는 이력에 남는다
    await mockSubmitQuiz(quiz.id, []);
    const review = await studyOf();
    expect(review.status).toBe('review_needed');
    expect(review.checkHistory).toHaveLength(2);
  });
});

describe('체험 모드 사전·사후평가', () => {
  it('예시 사전평가가 있는 자료는 사후평가를 이어 만들고, 풀면 예시 사전평가와 비교한다', async () => {
    const course = await mockGetAssessmentComparison({ courseId: 1 });
    const post = await mockCreateAssessment({
      requestKey: 'e',
      materialId: 1,
      kind: 'post',
    });
    expect(post.assessmentKind).toBe('post');
    expect(post.preAssessmentId).toBe(1);
    expect(post.questions).toHaveLength(6);

    await mockSubmitQuiz(
      post.id,
      post.questions.map((question) => ({
        questionId: question.id,
        choiceIndex: bankQuestion(question.text).answerIndex,
        text: bankQuestion(question.text).acceptedAnswers?.[0],
      })),
    );
    const comparison = await mockGetAssessmentComparison({ materialId: 1 });
    expect(comparison.pre?.score).toBe(7);
    expect(comparison.post?.quizId).toBe(post.id);
    expect(comparison.post?.score).toBe(comparison.post?.maxScore);
    expect(comparison.overallDelta).toBe(42);
    expect(
      comparison.concepts.find(
        (concept) => concept.conceptId === 'light-primaries',
      ),
    ).toMatchObject({ preScore: 1, status: 'improved' });
    // 과목 비교는 더 최근 사전평가(자료 2) 기준 그대로다
    expect(await mockGetAssessmentComparison({ courseId: 1 })).toEqual(course);
  });

  it('사전평가 없이 사후평가는 만들지 않고, 둘을 풀면 비교가 그 결과로 바뀐다', async () => {
    await expect(
      mockCreateAssessment({ requestKey: 'p', materialId: 3, kind: 'post' }),
    ).rejects.toThrow('사전평가');

    const pre = await mockCreateAssessment({
      requestKey: 'a',
      materialId: 3,
      kind: 'pre',
      questionTypes: ['multiple_choice'],
      questionCount: 2,
    });
    expect(pre.assessmentKind).toBe('pre');
    expect(pre.courseId).toBe(2);
    expect(pre.title).toBe('영정법 연습문제 풀이 · 사전평가 (체험 예시)');
    await mockSubmitQuiz(pre.id, []);

    const post = await mockCreateAssessment({
      requestKey: 'b',
      materialId: 3,
      kind: 'post',
    });
    expect(post.preAssessmentId).toBe(pre.id);
    expect(post.questions).toHaveLength(2);
    await mockSubmitQuiz(
      post.id,
      post.questions.map((question) => ({
        questionId: question.id,
        choiceIndex: bankQuestion(question.text).answerIndex!,
      })),
    );

    const comparison = await mockGetAssessmentComparison({ courseId: 2 });
    expect(comparison.material).toEqual({
      id: 3,
      title: '영정법 연습문제 풀이',
    });
    expect(comparison.overallDelta).toBe(100);
    expect(comparison.concepts).toEqual([
      expect.objectContaining({
        conceptId: 'yeongjeong',
        delta: 100,
        status: 'improved',
      }),
    ]);
  });
});
