import type {
  AnalysisRun,
  AnalysisRunStart,
  ConceptFeedback,
  ConceptFeedbackInput,
  ConceptJudgment,
  ConceptResult,
  JudgmentEvidence,
  LatestAnalysis,
  ProviderStatus,
} from '@/types';
import { ApiError } from '@/api/request';
import { mockDelay } from './delay';

// 시연 과목(색채학 기초)에 맞춘 샘플 분석 결과. 화면 확인용 예시이고 실제 모델이 판단한 값이 아니다.
// 교재 문장은 넣지 않는다. 핵심 차별점(세 모델이 따로 판단하고 비교)을 보여 주려고 세 모델 모두 판단한 상태로 둔다.
// 개념 이름은 자료·커리큘럼·퀴즈 목업(빛의 삼원색·보색·무채색·색의 삼원색)과 같게 맞추고,
// 색온도는 자료 없이 대화에만 나온 개념이다 (대화만으로는 숙련도를 정하지 않는다는 예시).
// 핵심 장면: 10월 2일 "빛과 색 복습" 대화에서 빛 섞기를 물감 섞기로 헷갈렸다
const PROVIDERS: ProviderStatus[] = [
  { provider: 'gpt', model: null, configured: true },
  { provider: 'claude', model: null, configured: true },
  { provider: 'gemini', model: null, configured: true },
];

const question = (
  messageId: number,
  excerpt: string,
  conversationTitle = '빛과 색 복습',
): JudgmentEvidence => ({
  messageId,
  conversationId: 11,
  conversationTitle,
  role: 'user',
  kind: 'user_question',
  aiNote: null,
  excerpt,
});

const explanation = (
  messageId: number,
  excerpt: string,
  conversationTitle = '물감과 빛 정리',
): JudgmentEvidence => ({
  messageId,
  conversationId: 12,
  conversationTitle,
  role: 'user',
  kind: 'user_explanation',
  aiNote: null,
  excerpt,
});

const judgment = (
  provider: ConceptJudgment['provider'],
  status: ConceptJudgment['status'],
  aiReason: string,
  evidence: JudgmentEvidence[],
  extra: Partial<ConceptJudgment> = {},
): ConceptJudgment => ({
  provider,
  model: null,
  status,
  reportedStatus: status,
  adjustedReason: null,
  aiReason,
  aiNeedsCheck: null,
  aiRecommendedActivity: null,
  evidence,
  ...extra,
});

type Mastery = NonNullable<ConceptResult['mastery']>;
type MasteryRecord = Mastery['history'][number];

// 숙련도 기록 한 줄 (서버 concept_mastery 모양)
const record = (
  recordedAt: string,
  level: MasteryRecord['level'],
  quizGradedCount: number,
  quizRate: number | null,
  conversationCount = 0,
  conversationStatus: MasteryRecord['conversationStatus'] = null,
): MasteryRecord => ({
  recordedAt,
  level,
  quizGradedCount,
  quizRate,
  conversationCount,
  conversationStatus,
  formulaVersion: '2',
});

// 숙련도 예시. 값은 서버 MasteryCalculator 규칙(퀴즈 1문제 1.0이고 값은 문제마다 점수 ÷ 그 문제 만점, 대화 1건 0.5, 점수 = (Σw·s + 1) ÷ (Σw + 2),
// 근거 무게 3.0 미만이면 근거 부족, 0.4 미만 보완 필요, 0.7 이상 강점)으로 직접 계산한 값이다.
// 퀴즈 근거는 커리큘럼 목업의 사전평가(SAMPLE_PRE)와 확인 퀴즈(mocks/study.ts SAMPLE_CHECKS)를 더한 것
const PRE_TEST = '2026-11-01T10:30:00';
const ANALYZED = '2026-11-02T16:20:00';

const RUN: AnalysisRun = {
  id: 1,
  courseId: 1,
  status: 'completed',
  promptVersion: 'example-v2',
  createdAt: '2026-11-02T16:19:00+09:00',
  completedAt: '2026-11-02T16:20:00+09:00',
  input: { conversationCount: 12, messageCount: 340, truncatedMessageCount: 0 },
  models: [
    {
      provider: 'gpt',
      model: null,
      status: 'succeeded',
      message: null,
      judgedConceptCount: 5,
      droppedEvidenceCount: 0,
    },
    {
      provider: 'claude',
      model: null,
      status: 'succeeded',
      message: null,
      judgedConceptCount: 5,
      droppedEvidenceCount: 1,
    },
    {
      provider: 'gemini',
      model: null,
      status: 'succeeded',
      message: null,
      judgedConceptCount: 5,
      droppedEvidenceCount: 0,
    },
  ],
  concepts: [
    {
      // 모델 3개 중 2개가 이해 부족(다수 의견) + 퀴즈 6문제 중 2문제 → 보완 필요
      concept: '빛의 삼원색',
      comparison: {
        outcome: 'majority',
        status: 'not_understood',
        judgedCount: 3,
        agreeCount: 2,
        calledCount: 3,
      },
      judgments: [
        judgment(
          'gpt',
          'not_understood',
          '빛 섞기를 물감 섞기처럼 말했어요. 질문을 다시 한 것만으로 판단하지 않았고, 잘못된 자기 설명을 근거로 봤어요.',
          [
            {
              ...question(
                101,
                '그럼 빨강 빛이랑 초록 빛을 섞으면 갈색이야? 물감이랑 뭐가 달라?',
              ),
              behavior: 'confusion_expressed',
            },
            {
              ...explanation(
                104,
                '빛도 물감처럼 섞을수록 어두워지니까 빨강이랑 초록 빛을 섞으면 갈색이 되는 거지.',
              ),
              behavior: 'incorrect_explanation',
            },
          ],
          {
            aiRecommendedActivity:
              '빛을 섞을 때와 물감을 섞을 때 나오는 색을 표로 나눠 정리해 보기',
            aiMisconception: '빛을 섞으면 물감처럼 어두워진다고 혼동',
            aiNeedsCheck:
              '빛은 섞을수록 밝아진다는 점을 확인 퀴즈로 확인해 보세요.',
          },
        ),
        judgment(
          'claude',
          'not_understood',
          '설명을 들은 뒤에도 물감과 뭐가 다른지 다시 물었어요.',
          [
            {
              ...question(
                101,
                '그럼 빨강 빛이랑 초록 빛을 섞으면 갈색이야? 물감이랑 뭐가 달라?',
              ),
              behavior: 'confusion_expressed',
            },
          ],
        ),
        judgment(
          'gemini',
          'partial',
          '빨강·초록·파랑이 화면의 기본 색이라는 건 알고 있었어요. 섞으면 어떻게 되는지는 물감과 헷갈렸어요.',
          [
            {
              ...question(
                101,
                '그럼 빨강 빛이랑 초록 빛을 섞으면 갈색이야? 물감이랑 뭐가 달라?',
              ),
              behavior: 'confusion_expressed',
            },
          ],
        ),
      ],
      feedback: null,
      studyOrder: 1,
      recommendConfirmQuiz: false,
      mastery: {
        level: 'needs_work',
        score: 0.33,
        evidenceWeight: 7,
        quizGradedCount: 6,
        quizRate: 0.33,
        conversationCount: 2,
        conversationStatus: 'not_understood',
        formulaVersion: '2',
        quizNeeded: null,
        history: [
          record(PRE_TEST, 'normal', 3, 0.33),
          record(ANALYZED, 'needs_work', 6, 0.33, 2, 'not_understood'),
        ],
      },
    },
    {
      // 세 모델 판단이 모두 달라 대화는 숙련도에 넣지 않음, 퀴즈 5문제 중 3문제 → 보통
      concept: '색의 삼원색',
      comparison: {
        outcome: 'disagreement',
        status: null,
        judgedCount: 3,
        agreeCount: 1,
        calledCount: 3,
      },
      judgments: [
        judgment(
          'gpt',
          'partial',
          '물감은 섞을수록 어두워진다는 점은 설명했지만, 프린터에 검정 잉크가 왜 따로 있는지는 묻기만 했어요.',
          [explanation(201, '물감은 섞을수록 어두워지는 거라고 이해했어')],
          {
            aiRecommendedActivity:
              '빛을 섞을 때와 잉크를 섞을 때를 예시로 비교해 설명해 보기',
          },
        ),
        judgment(
          'claude',
          'not_understood',
          '색의 삼원색을 빨강·초록·파랑이라고 쓴 부분이 있어 빛의 삼원색과 섞여 있어요.',
          [question(203, '물감 삼원색도 빨강·초록·파랑 맞지?')],
        ),
        judgment(
          'gemini',
          'understood',
          '섞을수록 어두워진다는 성질을 자기 말로 설명했고, 검정 잉크를 따로 쓰는 이유도 물었어요.',
          [explanation(201, '물감은 섞을수록 어두워지는 거라고 이해했어')],
        ),
      ],
      feedback: null,
      studyOrder: 2,
      recommendConfirmQuiz: false,
      mastery: {
        level: 'normal',
        score: 0.57,
        evidenceWeight: 5,
        quizGradedCount: 5,
        quizRate: 0.6,
        conversationCount: 0,
        conversationStatus: null,
        formulaVersion: '2',
        quizNeeded: null,
        history: [
          record(PRE_TEST, 'normal', 3, 0.33),
          record(ANALYZED, 'normal', 5, 0.6),
        ],
      },
    },
    {
      // 대화에서는 세 모델 모두 이해로 봤지만 퀴즈 근거가 없어 근거 부족 (대화만으로 단정하지 않음)
      concept: '색온도',
      comparison: {
        outcome: 'unanimous',
        status: 'understood',
        judgedCount: 3,
        agreeCount: 3,
        calledCount: 3,
      },
      judgments: [
        judgment(
          'gpt',
          'understood',
          '숫자가 낮으면 주황빛, 높으면 푸른빛이라는 걸 직접 설명했어요.',
          [
            explanation(
              401,
              '숫자가 낮은 조명은 주황빛이고, 숫자가 높으면 푸른빛이 도는 거야',
            ),
          ],
        ),
        judgment(
          'claude',
          'understood',
          '숫자와 조명 색의 관계를 스스로 짚었어요.',
          [
            explanation(
              401,
              '숫자가 낮은 조명은 주황빛이고, 숫자가 높으면 푸른빛이 도는 거야',
            ),
          ],
        ),
        judgment(
          'gemini',
          'understood',
          '주황빛 조명이 따뜻한 느낌을 주는 것을 숫자가 낮은 것과 스스로 연결했어요.',
          [
            explanation(
              402,
              '주황빛 조명이 따뜻해 보이는 건 색온도 숫자가 낮아서구나',
            ),
          ],
        ),
      ],
      feedback: null,
      studyOrder: 5,
      recommendConfirmQuiz: false,
      mastery: {
        level: 'insufficient_evidence',
        score: null,
        evidenceWeight: 1.5,
        quizGradedCount: 0,
        quizRate: null,
        conversationCount: 3,
        conversationStatus: 'understood',
        formulaVersion: '2',
        quizNeeded: 2,
        history: [
          record(ANALYZED, 'insufficient_evidence', 0, null, 3, 'understood'),
        ],
      },
    },
    {
      // 세 모델 모두 판단 근거 부족이라 대화는 넣지 않음, 사전평가 3문제 중 2문제 → 보통
      concept: '무채색',
      comparison: {
        outcome: 'unanimous',
        status: 'insufficient_evidence',
        judgedCount: 3,
        agreeCount: 3,
        calledCount: 3,
      },
      judgments: [
        judgment(
          'gpt',
          'insufficient_evidence',
          '무채색을 다룬 메시지가 거의 없어요.',
          [],
        ),
        judgment(
          'claude',
          'insufficient_evidence',
          'AI 설명만 있고 내가 쓴 메시지가 없어요.',
          [],
          {
            reportedStatus: 'understood',
            adjustedReason:
              '사용자가 쓴 메시지 근거가 없어 판단 근거 부족으로 봤어요.',
          },
        ),
        judgment(
          'gemini',
          'insufficient_evidence',
          '회색도 무채색인지 한 번 물은 것 말고는 근거가 없어요.',
          [],
        ),
      ],
      feedback: null,
      studyOrder: 3,
      recommendConfirmQuiz: false,
      mastery: {
        level: 'normal',
        score: 0.6,
        evidenceWeight: 3,
        quizGradedCount: 3,
        quizRate: 0.67,
        conversationCount: 0,
        conversationStatus: null,
        formulaVersion: '2',
        quizNeeded: null,
        history: [record(PRE_TEST, 'normal', 3, 0.67)],
      },
    },
    {
      // 3개 중 2개가 부분 이해 + 사전평가 3문제 모두 정답 → 강점
      concept: '보색',
      comparison: {
        outcome: 'majority',
        status: 'partial',
        judgedCount: 3,
        agreeCount: 2,
        calledCount: 3,
      },
      judgments: [
        judgment(
          'gpt',
          'partial',
          '빨강의 보색이 청록이라는 점은 설명했지만, 나머지 짝은 묻기만 했어요.',
          [explanation(501, '빛에서 빨강이랑 마주 보는 색은 청록이지')],
        ),
        judgment(
          'claude',
          'partial',
          '한 쌍은 맞게 썼지만 나란히 두면 서로 더 또렷해 보인다는 점까지는 설명하지 않았어요.',
          [explanation(501, '빛에서 빨강이랑 마주 보는 색은 청록이지')],
        ),
        judgment(
          'gemini',
          'understood',
          '보색이 색 동그라미에서 마주 보는 색이라는 뜻을 스스로 연결했어요.',
          [explanation(501, '빛에서 빨강이랑 마주 보는 색은 청록이지')],
        ),
      ],
      feedback: null,
      studyOrder: 4,
      recommendConfirmQuiz: false,
      mastery: {
        level: 'strong',
        score: 0.75,
        evidenceWeight: 3.5,
        quizGradedCount: 3,
        quizRate: 1,
        conversationCount: 1,
        conversationStatus: 'partial',
        formulaVersion: '2',
        quizNeeded: null,
        history: [
          record(PRE_TEST, 'strong', 3, 1),
          record(ANALYZED, 'strong', 3, 1, 1, 'partial'),
        ],
      },
    },
  ],
  // 목업에서만 동적 배치 예시를 보여 준다 (백엔드는 아직 배치를 주지 않는다)
  layout: {
    aiSummary:
      '전체 상태를 먼저 보여 주고, 이해 부족과 의견이 갈린 개념을 목록 맨 앞에 두었어요.',
    basis: {
      notUnderstoodCount: 1,
      disagreementCount: 1,
      conversationCount: 12,
    },
    items: [
      {
        component: 'summary',
        order: 1,
        size: 'wide',
        aiReason: '개념 단계와 평가 결과를 먼저 한눈에 보게',
      },
      {
        component: 'concepts',
        order: 2,
        size: 'wide',
        aiReason: '이해 부족·의견이 갈린 개념부터 살펴보게',
      },
      {
        component: 'models',
        order: 3,
        size: 'wide',
        aiReason: '어떤 모델이 판단했는지 확인',
      },
    ],
  },
};

// 과목별 최근 분석 (목업에서는 분석을 시작하면 여기에 남는다, 새로고침하면 처음으로)
const latest = new Map<number, AnalysisRun>([[1, RUN]]);
// 내가 남긴 피드백 (과목 id → 개념 → 피드백)
const feedbacks = new Map<number, Map<string, ConceptFeedback>>();

// 개념별 검증 상태 예시. 값은 서버 ConceptVerification 규칙(모델 의견 비교 + 확인 퀴즈 결과)으로 직접 정한 것이다
const VERIFICATIONS: Record<
  string,
  Pick<ConceptResult, 'verification' | 'misconception'>
> = {
  '빛의 삼원색': {
    misconception: { flaggedCount: 1, judgedCount: 3 },
    verification: {
      status: 'verified',
      reasons: [
        '판단한 모델 3개 중 2개가 같은 의견(다수 의견)이에요.',
        'AI 판단과 확인 퀴즈 결과(33%, 채점된 문제 6개)가 같은 방향이에요.',
      ],
      holdReason: null,
      quizComparison: 'consistent',
      recommendCheckQuiz: false,
    },
  },
  '색의 삼원색': {
    misconception: { flaggedCount: 0, judgedCount: 3 },
    verification: {
      status: 'needs_check',
      reasons: [
        '판단한 모델 3개의 의견이 서로 달라요.',
        '확인 퀴즈 결과는 60%, 채점된 문제 5개예요(AI 판단과 따로 봐요).',
      ],
      holdReason: '판단한 모델 3개의 의견이 서로 달라요.',
      quizComparison: 'not_compared',
      recommendCheckQuiz: true,
    },
  },
  색온도: {
    misconception: { flaggedCount: 0, judgedCount: 3 },
    verification: {
      status: 'partial',
      reasons: [
        '판단한 모델 3개가 같은 의견이에요(의견 일치는 정확도가 아니에요).',
        'AI 추정만 있고 확인 퀴즈로 확인하지 않았어요(채점된 문제 2개 이상 필요).',
      ],
      holdReason: null,
      quizComparison: 'no_quiz',
      recommendCheckQuiz: true,
    },
  },
  무채색: {
    misconception: { flaggedCount: 0, judgedCount: 3 },
    verification: {
      status: 'insufficient',
      reasons: [
        '사용자 발언에 판단 근거가 부족해 AI가 판단을 보류했어요. 근거 부족은 이해 부족이 아니에요.',
        '확인 퀴즈 결과는 67%, 채점된 문제 3개예요(AI 판단과 따로 봐요).',
      ],
      holdReason:
        '사용자 발언에 판단 근거가 부족해 AI가 판단을 보류했어요. 근거 부족은 이해 부족이 아니에요.',
      quizComparison: 'not_compared',
      recommendCheckQuiz: true,
    },
  },
  보색: {
    misconception: { flaggedCount: 0, judgedCount: 3 },
    verification: {
      status: 'partial',
      reasons: [
        '판단한 모델 3개 중 2개가 같은 의견(다수 의견)이에요.',
        '부분 이해는 퀴즈 결과와 방향을 비교하지 않아요. 퀴즈 결과는 따로 보세요.',
      ],
      holdReason: null,
      quizComparison: 'not_compared',
      recommendCheckQuiz: true,
    },
  },
};

// 서버처럼 읽을 때마다 피드백을 붙이고 순서를 다시 매긴다: "더 공부할래요"가 맨 앞, 나머지는 원래 순서.
// AI 판단(comparison·judgments)은 바꾸지 않는다
function withFeedback(run: AnalysisRun): AnalysisRun {
  const mine = feedbacks.get(run.courseId);
  const concepts = run.concepts
    .map((item) => ({
      ...item,
      ...VERIFICATIONS[item.concept],
      feedback: mine?.get(item.concept) ?? null,
    }))
    .sort(
      (a, b) =>
        Number(b.feedback?.feedback === 'want_to_study') -
          Number(a.feedback?.feedback === 'want_to_study') ||
        a.studyOrder - b.studyOrder,
    )
    .map((item, index) => ({
      ...item,
      studyOrder: index + 1,
      recommendConfirmQuiz: item.feedback?.feedback === 'already_know',
    }));
  return { ...run, concepts };
}

export function mockGetProviders(): Promise<ProviderStatus[]> {
  return mockDelay(PROVIDERS);
}

// 체험에서 분석하기를 누른 뒤 결과가 나오기까지 걸리는 시간 (서버처럼 진행 중을 보여 주려고)
export const MOCK_ANALYSIS_MS = 2_500;
// 진행 중인 예시 분석 (과목 id → 끝날 분석과 끝나는 시각)
const pending = new Map<number, { run: AnalysisRun; readyAt: number }>();

// 끝날 시각이 지난 예시 분석은 최근 분석이 되고, 그 전에는 진행 중인 시도로 보인다. 체험에는 실패한 시도가 없다
export function mockGetLatestAnalysis(
  courseId: number,
): Promise<LatestAnalysis> {
  const waiting = pending.get(courseId);
  if (waiting && Date.now() >= waiting.readyAt) {
    latest.set(courseId, {
      ...waiting.run,
      completedAt: new Date().toISOString(),
    });
    pending.delete(courseId);
  }
  const run = latest.get(courseId);
  const attempt = pending.get(courseId);
  return mockDelay({
    run: run ? withFeedback(run) : null,
    lastAttempt: attempt
      ? {
          runId: attempt.run.id,
          status: 'running' as const,
          startedAt: attempt.run.createdAt,
          finishedAt: null,
          message: null,
        }
      : null,
  });
}

export function mockSaveConceptFeedback(
  courseId: number,
  input: ConceptFeedbackInput,
): Promise<ConceptFeedback> {
  const mine = feedbacks.get(courseId) ?? new Map<string, ConceptFeedback>();
  const saved: ConceptFeedback = {
    id: mine.get(input.concept)?.id ?? Date.now(),
    courseId,
    concept: input.concept,
    feedback: input.feedback,
    comment: input.comment ?? null,
    analysisRunId: input.analysisRunId ?? null,
    updatedAt: new Date().toISOString(),
    nextAction:
      input.feedback === 'already_know' ? 'confirm_quiz' : 'prioritize_study',
  };
  mine.set(input.concept, saved);
  feedbacks.set(courseId, mine);
  return mockDelay(saved);
}

export function mockDeleteConceptFeedback(id: number): Promise<void> {
  for (const mine of feedbacks.values()) {
    for (const [concept, item] of mine) {
      if (item.id === id) mine.delete(concept);
    }
  }
  return mockDelay(undefined);
}

// 예시 분석 결과가 있는 과목 (RUN의 개념은 이 과목 키워드다)
const EXAMPLE_COURSE_ID = RUN.courseId;
export const NO_EXAMPLE_ANALYSIS_MESSAGE =
  "체험에서는 '색채학 기초' 과목만 예시 분석 결과가 있어요. 실제 서비스에서는 이 과목의 AI 대화를 가져온 뒤 분석해요.";

// 목업은 예시 과목만 다시 분석할 수 있다. 다른 과목에 색채학 기초 개념을 보여 주지 않고,
// 실제 서버가 분석할 대화가 없을 때처럼 오류로 알린다
export function mockStartAnalysis(courseId: number): Promise<AnalysisRunStart> {
  if (courseId !== EXAMPLE_COURSE_ID) {
    return mockDelay(null, 600).then(() => {
      throw new ApiError(NO_EXAMPLE_ANALYSIS_MESSAGE, 400);
    });
  }
  const now = Date.now();
  const run: AnalysisRun = {
    ...RUN,
    id: now,
    courseId,
    createdAt: new Date(now).toISOString(),
    completedAt: null,
  };
  pending.set(courseId, { run, readyAt: now + MOCK_ANALYSIS_MS });
  return mockDelay(
    { runId: run.id, status: 'running' as const, startedAt: run.createdAt },
    400,
  );
}
