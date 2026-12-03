import type {
  AssessmentComparison,
  AssessmentCreateInput,
  BloomLevel,
  QuestionSource,
  Quiz,
  QuizAnswer,
  QuizCreateInput,
  QuizResult,
  QuizResultItem,
  QuizSummary,
} from '@/types';
import { ApiError } from '@/api/request';
import { mockDelay } from './delay';
import { persisted } from './storage';
import { mockMaterialsSnapshot } from './materials';

// 목업 전용. 실제 서비스에서는 서버가 AI로 퀴즈를 만들고, 채점도 서버 코드가 한다 (프론트는 채점하지 않음).
// 문제는 샘플 자료(mocks/materials.ts)를 바탕으로 직접 쓴 예시이고 시험 문제 원문이 아니다.
// 목업은 AI를 부르지 않는다: 만들기는 예시 문제를 돌려주고(generatedBy: null), 서술형·일치하지 않는 주관식은 "채점 대기"로 둔다
interface MockQuestion {
  id: number;
  type?: 'multiple_choice' | 'short_answer' | 'essay';
  text: string;
  choices: string[];
  answerIndex: number;
  acceptedAnswers?: string[];
  rubric?: { criterion: string; points: number }[];
  conceptIds: string[];
  // AI가 쓴 해설이라고 가정한 글
  aiExplanation: string;
  // 인지 수준·출제 목표·자료 근거 (예시. 실제 서버는 근거를 원문과 대조해 정한다)
  bloomLevel?: BloomLevel;
  objective?: string;
  source?: QuestionSource;
}

interface MockQuiz extends Omit<
  Quiz,
  | 'questions'
  | 'mode'
  | 'difficulty'
  | 'jobField'
  | 'jobFieldOther'
  | 'examScope'
  | 'generatedBy'
  | 'materialContentUsed'
  | 'mockExam'
  | 'assessmentKind'
  | 'preAssessmentId'
  | 'materialContentNote'
  | 'topicSource'
  | 'checkTopic'
> {
  mode?: Quiz['mode'];
  checkTopic?: Quiz['checkTopic'];
  // 자료 본문으로 만든 예시 퀴즈의 자료 위치 (없으면 자료를 읽지 않은 퀴즈)
  materialScope?: string;
  bloomTargets?: BloomLevel[];
  questions: MockQuestion[];
}

// 개념 id·이름은 자료 목업(mocks/materials.ts)과 같게 맞춘다
const CONCEPT_NAMES: Record<string, string> = {
  daedong: '대동법',
  gyunyeok: '균역법',
  samjeong: '삼정의 문란',
  yeongjeong: '영정법',
  'present-perfect': '현재완료',
};

const QUIZZES: MockQuiz[] = [
  {
    id: 1,
    title: '대동법과 균역법',
    courseId: 1,
    materialId: 1,
    materialScope: '문단 1, 문단 2, 문단 3',
    bloomTargets: ['remember', 'understand', 'apply'],
    questions: [
      {
        id: 11,
        bloomLevel: 'apply',
        objective:
          '공납의 부담을 줄인 제도를 주어진 상황에 적용해 고를 수 있다',
        source: {
          check: 'verified',
          quote: '토지 결수에 따라 쌀·베·돈으로 내게 바꿨다',
          location: '문단 1',
          note: null,
          answerInSource: false,
        },
        text: '어느 마을 농민들이 집집마다 꿀을 바치느라 힘들어해요. 꿀 대신 가진 땅 넓이에 맞춰 쌀로 내게 한 제도는 무엇일까요?',
        choices: ['영정법', '대동법', '균역법', '과전법'],
        answerIndex: 1,
        conceptIds: ['daedong'],
        aiExplanation:
          '특산물(공납)을 토지 기준으로 쌀·베·돈으로 내게 한 제도가 대동법이에요. 영정법은 토지 세금(전세), 균역법은 군포를 고쳤어요.',
      },
      {
        id: 12,
        text: '균역법이 고친 세금은 무엇일까요?',
        choices: [
          '군포(군역)',
          '특산물(공납)',
          '토지 세금(전세)',
          '곡식 빌려주기(환곡)',
        ],
        answerIndex: 0,
        conceptIds: ['gyunyeok', 'daedong'],
        aiExplanation:
          '균역법은 군대에 가는 대신 내던 군포를 2필에서 1필로 줄였어요. 특산물을 고친 대동법과 헷갈리기 쉬워요.',
        bloomLevel: 'understand',
        objective: '대동법과 균역법이 고친 세금의 차이를 설명할 수 있다',
        source: {
          check: 'partial',
          quote: '군포를 1년에 2필에서 1필로 줄이고',
          location: '문단 2',
          note: 'AI가 적은 위치(문단 4)가 실제 위치와 달라 실제 위치로 고쳤어요.',
          answerInSource: true,
        },
      },
      {
        id: 13,
        text: '19세기 세도 정치 때 흐트러진 세 가지 세금 행정(삼정)에 들지 않는 것은 무엇일까요?',
        choices: ['전정', '군정', '환곡', '공인'],
        answerIndex: 3,
        conceptIds: ['samjeong'],
        bloomLevel: 'remember',
        objective: '삼정을 이루는 세 가지를 떠올릴 수 있다',
        source: {
          check: 'verified',
          quote: '전정·군정·환곡이 흐트러져',
          location: '문단 3',
          note: null,
          answerInSource: true,
        },
        aiExplanation:
          '삼정은 전정(토지 세금)·군정(군포)·환곡(곡식 빌려주기)이에요. 공인은 대동법 뒤 관청에 물건을 대던 상인이에요.',
      },
    ],
  },
  {
    id: 2,
    title: '영정법과 조선 후기 세금',
    courseId: 1,
    materialId: 2,
    questions: [
      {
        id: 21,
        text: '영정법에 대한 설명으로 옳은 것은 무엇일까요?',
        choices: [
          '풍년이면 세금을 더 걷었다',
          '풍흉과 상관없이 토지 1결당 쌀 4~6두로 고정했다',
          '특산물을 쌀로 바꿔 내게 했다',
          '군포를 1필로 줄였다',
        ],
        answerIndex: 1,
        conceptIds: ['yeongjeong'],
        aiExplanation:
          '영정법은 풍년·흉년과 상관없이 토지 세금(전세)을 고정했어요. 특산물은 대동법, 군포는 균역법이에요.',
      },
      {
        id: 22,
        text: '영정법으로 세율이 낮아졌는데도 농민 부담이 크게 줄지 않은 이유는 무엇일까요?',
        choices: [
          '같은 세금을 두 번 걷어서',
          '여러 가지 부가세가 함께 붙어서',
          '군포가 2필로 늘어서',
          '공납이 모두 없어져서',
        ],
        answerIndex: 1,
        conceptIds: ['yeongjeong'],
        aiExplanation:
          '운반비·수수료 같은 부가세가 함께 붙어 실제로 내는 양은 별로 줄지 않았어요.',
      },
    ],
  },
  {
    id: 3,
    title: '현재완료 기초',
    courseId: 2,
    materialId: 3,
    questions: [
      {
        id: 31,
        text: '다음 중 어법상 옳은 문장은 무엇일까요?',
        choices: [
          'I have seen him yesterday.',
          'I saw him yesterday.',
          'I have see him yesterday.',
          'I seen him yesterday.',
        ],
        answerIndex: 1,
        conceptIds: ['present-perfect'],
        aiExplanation:
          'yesterday처럼 지나간 시점을 콕 집는 말이 있으면 현재완료가 아니라 과거형을 써요.',
      },
      {
        id: 32,
        text: '"I have lived here for five years."의 현재완료는 어떤 쓰임일까요?',
        choices: ['경험', '계속', '완료', '결과'],
        answerIndex: 1,
        conceptIds: ['present-perfect'],
        aiExplanation:
          '5년 전부터 지금까지 계속 살고 있다는 뜻이라 계속 쓰임이에요. for·since와 자주 함께 써요.',
      },
    ],
  },
];

// 제출 결과는 새로고침해도 남도록 브라우저에 저장한다 (퀴즈 id → 가장 최근 결과)
const STORAGE_KEY = 'msg-mock-quiz-results-v2';

const resultStore = persisted<Record<number, QuizResult>>(STORAGE_KEY, {
  initial: () => ({}),
});
const getResults = () => resultStore.get();
const setResult = (quizId: number, result: QuizResult) => {
  resultStore.set({ ...getResults(), [quizId]: result });
};

// 체험 중 만든 퀴즈도 새로고침해도 남도록 브라우저에 저장한다 (최근 것이 앞).
// 체험을 시작·끝낼 때 결과와 같이 지워진다(store/useDemoStore.ts의 `msg-mock-*`)
const CREATED_KEY = 'msg-mock-created-quizzes';
// 매번 읽는다(cache: false). 저장소를 쓸 수 없을 때만 마지막으로 저장한 이번 화면 목록을 쓴다
const createdStore = persisted<MockQuiz[]>(CREATED_KEY, {
  initial: () => [],
  cache: false,
});
const loadCreated = () => createdStore.get();
const saveCreated = (list: MockQuiz[]) => createdStore.set(list);

// 만든 퀴즈 + 예시 퀴즈. 저장소를 매번 읽어서 체험을 새로 시작해 지운 뒤에도 옛 목록이 남지 않는다
const allQuizzes = (): MockQuiz[] => [...loadCreated(), ...QUIZZES];

// 새 퀴즈 id는 지금 있는 가장 큰 id 다음 (100부터). 새로고침 뒤에도 앞서 만든 퀴즈의 결과를 이어받지 않는다
export function nextCreatedQuizId(existing: { id: number }[]): number {
  return Math.max(99, ...existing.map((quiz) => quiz.id)) + 1;
}

function findQuiz(id: number): MockQuiz {
  const quiz = allQuizzes().find((item) => item.id === id);
  if (!quiz) throw new ApiError('퀴즈를 찾을 수 없어요.', 404);
  return quiz;
}

const typeOf = (question: MockQuestion) => question.type ?? 'multiple_choice';
const maxScoreOf = (question: MockQuestion) =>
  question.rubric?.reduce((sum, item) => sum + item.points, 0) ?? 1;

export function mockGetQuizzes(): Promise<QuizSummary[]> {
  const results = getResults();
  return mockDelay(
    allQuizzes().map(
      ({ id, title, courseId, materialId, questions, mode }) => ({
        id,
        title,
        courseId,
        materialId,
        questionCount: questions.length,
        lastCorrectCount: results[id]?.correctCount ?? null,
        mode: mode ?? null,
        difficulty: null,
        aiGenerated: false,
        lastScore: results[id]?.score ?? null,
        lastMaxScore: results[id]?.maxScore ?? null,
        lastPendingCount: results[id]?.pendingCount ?? null,
        lastReviewCount: results[id]?.reviewCount ?? null,
        mockExam: false,
        assessmentKind: null,
      }),
    ),
  );
}

// 풀기 화면에는 정답·해설을 보내지 않는다
export function mockGetQuiz(id: number): Promise<Quiz> {
  try {
    const { questions, ...quiz } = findQuiz(id);
    return mockDelay({
      ...quiz,
      mode: quiz.mode ?? null,
      difficulty: null,
      jobField: null,
      jobFieldOther: null,
      examScope: null,
      generatedBy: null,
      materialContentUsed: Boolean(quiz.materialScope),
      materialScope: quiz.materialScope ?? null,
      bloomTargets: quiz.bloomTargets ?? [],
      mockExam: false,
      assessmentKind: null,
      preAssessmentId: null,
      materialContentNote: null,
      topicSource: null,
      checkTopic: quiz.checkTopic ?? null,
      questions: questions.map((question) => ({
        id: question.id,
        type: typeOf(question),
        text: question.text,
        choices: question.choices,
        scenario: null,
        role: null,
        guide: null,
        criteria: [],
        maxScore: maxScoreOf(question),
        bloomLevel: question.bloomLevel ?? null,
      })),
    });
  } catch (error) {
    return Promise.reject(error);
  }
}

const normalize = (text: string) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\-_.,;:!?'"`()[\]{}·/]/g, '');

// 서버가 할 채점을 흉내 낸다 (AI 채점은 하지 않고 대기로 둔다)
export function mockSubmitQuiz(
  id: number,
  answers: QuizAnswer[],
): Promise<QuizResult> {
  try {
    const quiz = findQuiz(id);
    const results: QuizResultItem[] = quiz.questions.map((question) => {
      const answer = answers.find((item) => item.questionId === question.id);
      const type = typeOf(question);
      const maxScore = maxScoreOf(question);
      const text = answer?.text?.trim() || null;
      let correct = false;
      let pending = false;
      if (type === 'multiple_choice') {
        correct = (answer?.choiceIndex ?? -1) === question.answerIndex;
      } else if (text && type === 'short_answer') {
        correct = (question.acceptedAnswers ?? []).some(
          (item) => normalize(item) === normalize(text),
        );
        pending = !correct;
      } else if (text) {
        pending = true;
      }
      return {
        questionId: question.id,
        type,
        choiceIndex:
          type === 'multiple_choice' ? (answer?.choiceIndex ?? -1) : -1,
        textAnswer: text,
        correct,
        correctChoiceIndex:
          type === 'multiple_choice' ? question.answerIndex : null,
        concepts: question.conceptIds.map((conceptId) => ({
          conceptId,
          name: CONCEPT_NAMES[conceptId] ?? conceptId,
        })),
        aiExplanation: question.aiExplanation,
        score: correct ? maxScore : 0,
        maxScore,
        gradingStatus: pending ? 'pending' : 'graded',
        gradingMethod:
          type === 'multiple_choice' ? 'code' : pending ? 'ai' : 'match',
        gradingMessage: pending ? '목업에서는 AI 채점을 하지 않아요.' : null,
        aiCalledCount: 0,
        aiJudgedCount: 0,
        acceptedAnswers: question.acceptedAnswers ?? [],
        aiModelAnswer: null,
        rubric: (question.rubric ?? []).map((item) => ({
          ...item,
          earned: null,
          level: null,
          agreeCount: 0,
          judgedCount: 0,
          aiReason: null,
        })),
        aiFeedback: null,
        bloomLevel: question.bloomLevel ?? null,
        aiObjective: question.objective ?? null,
        source: question.source ?? null,
      };
    });
    const sources = quiz.questions.flatMap((question) =>
      question.source ? [question.source.check] : [],
    );
    const graded = results.filter((item) => item.gradingStatus === 'graded');
    const pendingCount = results.length - graded.length;
    const score = graded.reduce((sum, item) => sum + item.score, 0);
    const maxScore = graded.reduce((sum, item) => sum + item.maxScore, 0);
    const result: QuizResult = {
      submissionId: Date.now(),
      submittedAt: new Date().toISOString(),
      correctCount: results.filter((item) => item.correct).length,
      totalCount: results.length,
      score,
      maxScore,
      pendingCount,
      reviewCount: 0,
      mode: quiz.mode ?? null,
      results,
      assessment: {
        status:
          pendingCount > 0 || graded.length < 3
            ? 'needs_check'
            : maxScore > 0 && score / maxScore >= 0.8
              ? 'ready'
              : 'not_ready',
        reasons: ['목업 결과예요. 실제 판단은 서버가 해요.'],
        byType: [],
        byConcept: [],
      },
      suggestions: [],
      learningDesign: {
        bloomTargets: quiz.bloomTargets ?? [],
        promptVersion: null,
        materialContentUsed: Boolean(quiz.materialScope),
        materialScope: quiz.materialScope ?? null,
        missingConcepts: [],
        grounding: {
          verified: sources.filter((check) => check === 'verified').length,
          partial: sources.filter((check) => check === 'partial').length,
          failed: sources.filter((check) => check === 'failed').length,
          insufficient: sources.filter((check) => check === 'insufficient')
            .length,
        },
      },
    };
    setResult(id, result);
    return mockDelay(result, 600);
  } catch (error) {
    return Promise.reject(error);
  }
}

export function mockRegradeQuiz(id: number): Promise<QuizResult> {
  const result = getResults()[id];
  return result
    ? mockDelay(result)
    : Promise.reject(new ApiError('제출 기록을 찾을 수 없어요.', 404));
}

export function mockGetLatestQuizResult(
  id: number,
): Promise<QuizResult | null> {
  return mockDelay(getResults()[id] ?? null);
}

// 목업은 AI를 부르지 않는다. 고른 유형으로 예시 문제를 돌려주고 AI가 만든 것처럼 표시하지 않는다
export function mockCreateQuiz(input: QuizCreateInput): Promise<Quiz> {
  const id = nextCreatedQuizId(allQuizzes());
  const samples: Record<string, MockQuestion> = {
    multiple_choice: {
      id: id * 10 + 1,
      text: '집집마다 바치던 특산물을 토지 기준으로 쌀·베·돈으로 내게 한 제도는 무엇일까요?',
      choices: ['영정법', '균역법', '대동법', '호패법'],
      answerIndex: 2,
      conceptIds: ['daedong'],
      aiExplanation:
        '특산물(공납)을 토지 기준으로 쌀·베·돈으로 내게 바꾼 제도가 대동법이에요.',
      bloomLevel: 'apply',
    },
    short_answer: {
      id: id * 10 + 2,
      type: 'short_answer',
      text: '군포를 1년에 2필에서 1필로 줄인 제도는?',
      choices: [],
      answerIndex: -1,
      acceptedAnswers: ['균역법'],
      conceptIds: ['gyunyeok'],
      aiExplanation: '영조 때 시행된 균역법이 군포를 반으로 줄였어요.',
      bloomLevel: 'remember',
    },
    essay: {
      id: id * 10 + 3,
      type: 'essay',
      text: '대동법과 균역법이 각각 어떤 세금을 어떻게 고쳤는지 비교해 설명해 보세요.',
      choices: [],
      answerIndex: -1,
      rubric: [
        { criterion: '대동법이 고친 세금(공납) 설명', points: 3 },
        { criterion: '균역법이 고친 세금(군포)과 비교', points: 3 },
      ],
      conceptIds: ['gyunyeok', 'daedong'],
      aiExplanation: '',
      bloomLevel: 'understand',
    },
  };
  // 개념 확인 퀴즈면 그 개념으로 표시만 한다 (목업 문제는 예시 그대로, AI가 만든 것처럼 보이지 않게 제목에 목업을 붙인다)
  const checkName = input.checkConceptId
    ? (mockMaterialsSnapshot()
        .find((material) => material.id === input.materialId)
        ?.concepts.find((concept) => concept.conceptId === input.checkConceptId)
        ?.name ?? input.checkConceptId)
    : null;
  saveCreated([
    {
      id,
      title: checkName ? `${checkName} 확인 퀴즈 (목업)` : '예시 퀴즈 (목업)',
      courseId: input.courseId,
      materialId: input.checkConceptId ? (input.materialId ?? null) : null,
      mode: input.mode,
      bloomTargets: input.bloomLevels,
      checkTopic:
        input.checkConceptId && input.materialId
          ? {
              materialId: input.materialId,
              topicId: input.checkConceptId,
              name: checkName ?? input.checkConceptId,
            }
          : null,
      questions: input.questionTypes.map((type) => samples[type]),
    },
    ...loadCreated(),
  ]);
  return mockGetQuiz(id);
}

// 목업은 AI를 부르지 않으므로 만들기 요청은 바로 끝난 것으로 본다
export function mockGetGenerationStatus(requestKey: string) {
  void requestKey;
  return Promise.reject(
    new ApiError('퀴즈 만들기 요청을 찾을 수 없어요.', 404),
  );
}

// 목업은 AI를 부르지 않는다. 사전·사후평가는 예시 퀴즈를 돌려주고 AI가 만든 것처럼 표시하지 않는다
export function mockCreateAssessment(input: AssessmentCreateInput) {
  return mockCreateQuiz({
    requestKey: input.requestKey,
    courseId: 1,
    mode: 'self_development',
    questionTypes: ['multiple_choice', 'short_answer'],
    questionCount: 2,
    difficulty: 'medium',
  });
}

// 목업 비교 (예시 데이터)
// 예시 사전·사후평가 비교가 있는 과목
const EXAMPLE_ASSESSMENT_COURSE_ID = 1;

export function mockGetAssessmentComparison(target: {
  courseId?: number;
  materialId?: number;
}): Promise<AssessmentComparison> {
  // 예시 비교는 한국사 과목의 것이라 다른 과목·자료에는 "아직 사전평가가 없어요"로 보여 준다
  const courseId =
    target.courseId ??
    mockMaterialsSnapshot().find(
      (material) => material.id === target.materialId,
    )?.courseId;
  if (courseId !== undefined && courseId !== EXAMPLE_ASSESSMENT_COURSE_ID) {
    return mockDelay({
      basis: '최신 사전평가와 그 사후평가를 비교해요.',
      material: null,
      pre: null,
      post: null,
      overallDelta: null,
      concepts: [],
      comparability: null,
    });
  }
  // 대동법과 균역법 정리 노트(자료 1)는 사전평가만 본 상태다 (커리큘럼 STEP 1 "7/12점", STEP 4 "사후평가 아직"과 같다)
  if (target.materialId === CURRICULUM_MATERIAL_ID) {
    return mockDelay(CURRICULUM_PRE_ONLY);
  }
  // 과목 전체(대시보드)는 가장 최근 사전평가인 영정법 연습문제 풀이(자료 2)의 사전·사후 비교를 보여 준다
  return mockDelay(YEONGJEONG_COMPARISON);
}

// 커리큘럼이 기준으로 삼는 자료 (mocks/curriculum.ts의 첫 자료, 사전평가 11/1)
const CURRICULUM_MATERIAL_ID = 1;

const CURRICULUM_PRE_ONLY: AssessmentComparison = {
  basis: '최신 사전평가와 그 사후평가를 비교해요.',
  material: { id: 1, title: '대동법과 균역법 정리 노트' },
  pre: {
    quizId: 1,
    title: '대동법과 균역법 정리 노트 · 사전평가',
    submissionId: 1,
    submittedAt: '2026-11-01T10:00:00',
    questionCount: 6,
    gradedCount: 6,
    score: 7,
    maxScore: 12,
    pendingCount: 0,
    reviewCount: 0,
  },
  post: null,
  overallDelta: null,
  comparability: {
    sameConcepts: true,
    sameQuestionCount: true,
    sameQuestionTypes: true,
    sameDifficulty: true,
    notes: [],
  },
  // 개념마다 3점, 기준 60% (mocks/curriculum.ts SAMPLE_PRE와 같다)
  concepts: [
    preOnly('daedong', '대동법', 1),
    preOnly('gyunyeok', '균역법', 3),
    preOnly('samjeong', '삼정의 문란', 2),
    preOnly('yeongjeong', '영정법', 1),
  ],
};

function preOnly(conceptId: string, name: string, score: number) {
  return {
    conceptId,
    name,
    preScore: score,
    preMaxScore: 3,
    postScore: null,
    postMaxScore: null,
    delta: null,
    status: score / 3 >= 0.6 ? ('ok' as const) : ('weak' as const),
  };
}

// 영정법 연습문제 풀이(자료 2): 11/2 사전평가 → 11/3 사후평가. 커리큘럼(자료 1)보다 뒤에 본 평가라 과목 비교의 기준이 된다
const YEONGJEONG_COMPARISON: AssessmentComparison = {
  basis: '최신 사전평가와 그 사후평가를 비교해요.',
  material: { id: 2, title: '영정법 연습문제 풀이' },
  pre: {
    quizId: 1,
    title: '영정법 연습문제 풀이 · 사전평가',
    submissionId: 2,
    submittedAt: '2026-11-02T10:00:00',
    questionCount: 6,
    gradedCount: 6,
    score: 3,
    maxScore: 6,
    pendingCount: 0,
    reviewCount: 0,
  },
  post: {
    quizId: 2,
    title: '영정법 연습문제 풀이 · 사후평가',
    submissionId: 3,
    submittedAt: '2026-11-03T10:00:00',
    questionCount: 6,
    gradedCount: 6,
    score: 5,
    maxScore: 6,
    pendingCount: 0,
    reviewCount: 0,
  },
  overallDelta: 33,
  comparability: {
    sameConcepts: true,
    sameQuestionCount: true,
    sameQuestionTypes: true,
    sameDifficulty: true,
    notes: [
      '사후평가 문제는 같은 개념으로 새로 만든 문제라 문제 자체는 달라요.',
    ],
  },
  concepts: [
    {
      conceptId: 'yeongjeong',
      name: '영정법',
      preScore: 3,
      preMaxScore: 6,
      postScore: 5,
      postMaxScore: 6,
      delta: 33,
      status: 'improved',
    },
  ],
};

export function mockGetQuizAiStatus() {
  return mockDelay({
    available: false,
    generation: null,
    grading: [],
    message: '목업에서는 AI를 부르지 않아요. 예시 문제만 보여 줘요.',
    materialContentEnabled: false,
  });
}
