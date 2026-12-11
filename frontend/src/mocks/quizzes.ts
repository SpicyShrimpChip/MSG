import type {
  AssessmentComparison,
  AssessmentConceptDelta,
  AssessmentCreateInput,
  AssessmentSnapshot,
  BloomLevel,
  ConceptDeltaStatus,
  QuestionSource,
  QuestionType,
  Quiz,
  QuizAnswer,
  QuizConceptStat,
  QuizCreateInput,
  QuizResult,
  QuizResultItem,
  QuizSummary,
  RubricLevel,
} from '@/types';
import { ApiError } from '@/api/request';
import { mockDelay } from './delay';
import { persisted } from './storage';
import { mockMaterialsSnapshot } from './materials';
import { markMockOpenCheckQuiz, recordMockCheckAttempt } from './study';
import {
  BANK_CONCEPT_NAMES,
  QUIZ_BANK,
  type BankConcept,
  type BankQuestion,
} from './quizBank';

// 목업 전용. 실제 서비스에서는 서버가 AI로 퀴즈를 만들고, 채점도 서버 코드가 한다 (프론트는 채점하지 않음).
// 문제는 직접 쓴 예시(mocks/quizBank.ts)이고 시험 문제 원문이 아니다.
// 목업은 AI를 부르지 않는다: 만들기는 예시 문제 은행에서 고르고(generatedBy: null),
// 주관식은 인정하는 답 목록으로, 서술형은 기준마다 미리 정한 핵심 낱말로 코드에서만 예시 채점한다
interface MockQuestion {
  id: number;
  type?: 'multiple_choice' | 'short_answer' | 'essay';
  text: string;
  choices: string[];
  answerIndex: number;
  acceptedAnswers?: string[];
  // groups: 서술형 예시 채점에 쓰는 핵심 낱말 묶음 (mocks/quizBank.ts의 BankRubric)
  rubric?: { criterion: string; points: number; groups?: string[][] }[];
  conceptIds: string[];
  // AI가 쓴 해설·모범 답안이라고 가정한 글
  aiExplanation: string;
  modelAnswer?: string;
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
  difficulty?: Quiz['difficulty'];
  mockExam?: boolean;
  assessmentKind?: Quiz['assessmentKind'];
  preAssessmentId?: number | null;
  checkTopic?: Quiz['checkTopic'];
  // 자료 본문으로 만든 예시 퀴즈의 자료 위치 (없으면 자료를 읽지 않은 퀴즈)
  materialScope?: string;
  bloomTargets?: BloomLevel[];
  questions: MockQuestion[];
}

// 개념 id·이름은 자료 목업(mocks/materials.ts)·문제 은행(mocks/quizBank.ts)과 같다
const CONCEPT_NAMES = BANK_CONCEPT_NAMES;

const QUIZZES: MockQuiz[] = [
  {
    id: 1,
    title: '빛의 삼원색과 보색',
    courseId: 1,
    materialId: 1,
    materialScope: 'p. 3, p. 4',
    bloomTargets: ['remember', 'understand', 'apply'],
    questions: [
      {
        id: 11,
        bloomLevel: 'apply',
        objective:
          '빛을 섞는 상황에 빛의 삼원색 규칙을 적용해 결과 색을 고를 수 있다',
        source: {
          check: 'verified',
          quote: '섞을수록 밝아짐, 다 섞으면 흰색',
          location: 'p. 3',
          note: null,
          answerInSource: false,
        },
        text: '화면에서 빨강 빛과 초록 빛만 켜서 한곳에 겹쳤어요. 겹친 곳은 무슨 색으로 보일까요?',
        choices: ['갈색', '노랑', '보라', '검정'],
        answerIndex: 1,
        conceptIds: ['light-primaries'],
        aiExplanation:
          '빛은 섞을수록 밝아져서 빨강과 초록 빛을 섞으면 노랑이 돼요. 섞을수록 어두워지는 건 물감이에요.',
      },
      {
        id: 12,
        text: '보색에 대한 설명으로 알맞은 것은 무엇일까요?',
        choices: [
          '색 동그라미에서 마주 보는 두 색',
          '섞을수록 밝아지는 세 가지 빛',
          '색기가 없고 밝기만 다른 색',
          '조명의 색을 숫자로 나타낸 것',
        ],
        answerIndex: 0,
        conceptIds: ['complementary', 'light-primaries'],
        aiExplanation:
          '보색은 색 동그라미에서 마주 보는 두 색이고, 나란히 두면 서로 더 또렷해 보여요. 섞을수록 밝아지는 세 빛은 빛의 삼원색, 색기가 없는 색은 무채색, 조명 색을 숫자로 나타낸 건 색온도예요.',
        bloomLevel: 'understand',
        objective: '보색을 빛의 삼원색·무채색과 구분해 설명할 수 있다',
        source: {
          check: 'partial',
          quote: '색 동그라미에서 마주 보는 색',
          location: 'p. 4',
          note: 'AI가 적은 위치(p. 6)가 실제 위치와 달라 실제 위치로 고쳤어요.',
          answerInSource: true,
        },
      },
      {
        id: 13,
        text: '다음 중 무채색이 아닌 것은 무엇일까요?',
        choices: ['흰색', '회색', '검정', '노랑'],
        answerIndex: 3,
        conceptIds: ['achromatic'],
        bloomLevel: 'remember',
        objective: '무채색에 드는 색을 떠올릴 수 있다',
        source: {
          check: 'verified',
          quote: '흰색·회색·검정처럼 색기가 없는 색',
          location: 'p. 4',
          note: null,
          answerInSource: true,
        },
        aiExplanation:
          '무채색은 흰색·회색·검정처럼 색기가 없고 밝기만 다른 색이에요. 노랑은 색기가 있는 색이에요.',
      },
    ],
  },
  {
    id: 2,
    title: '색의 삼원색과 인쇄 잉크',
    courseId: 1,
    materialId: 2,
    questions: [
      {
        id: 21,
        text: '인쇄에 쓰는 잉크 세 가지(색의 삼원색)가 아닌 것은 무엇일까요?',
        choices: ['청록', '자홍', '노랑', '초록'],
        answerIndex: 3,
        conceptIds: ['color-primaries'],
        aiExplanation:
          '물감·인쇄 잉크의 기본 세 색은 청록(시안)·자홍(마젠타)·노랑이에요. 초록은 빛의 삼원색(빨강·초록·파랑)에 들어요.',
      },
      {
        id: 22,
        text: '프린터에 청록·자홍·노랑 잉크 말고 검정 잉크가 따로 있는 이유는 무엇일까요?',
        choices: [
          '세 잉크를 섞어도 진한 검정이 잘 안 나와서',
          '세 잉크를 섞으면 흰색이 돼서',
          '잉크는 섞을수록 밝아져서',
          '검정은 보색이 없어서',
        ],
        answerIndex: 0,
        conceptIds: ['color-primaries'],
        aiExplanation:
          '잉크는 섞을수록 어두워지지만, 세 가지를 섞어도 진한 검정이 잘 나오지 않아요. 그래서 인쇄에는 검정 잉크를 따로 써요. 섞어서 흰색이 되는 건 빛이에요.',
      },
    ],
  },
  {
    id: 3,
    title: '영정법과 조선 후기 세금',
    courseId: 2,
    materialId: 3,
    questions: [
      {
        id: 31,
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
        id: 32,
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
      ({
        id,
        title,
        courseId,
        materialId,
        questions,
        mode,
        difficulty,
        mockExam,
        assessmentKind,
      }) => ({
        id,
        title,
        courseId,
        materialId,
        questionCount: questions.length,
        lastCorrectCount: results[id]?.correctCount ?? null,
        mode: mode ?? null,
        difficulty: difficulty ?? null,
        aiGenerated: false,
        lastScore: results[id]?.score ?? null,
        lastMaxScore: results[id]?.maxScore ?? null,
        lastPendingCount: results[id]?.pendingCount ?? null,
        lastReviewCount: results[id]?.reviewCount ?? null,
        mockExam: mockExam ?? false,
        assessmentKind: assessmentKind ?? null,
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
      difficulty: quiz.difficulty ?? null,
      jobField: null,
      jobFieldOther: null,
      examScope: null,
      generatedBy: null,
      materialContentUsed: Boolean(quiz.materialScope),
      materialScope: quiz.materialScope ?? null,
      bloomTargets: quiz.bloomTargets ?? [],
      mockExam: quiz.mockExam ?? false,
      assessmentKind: quiz.assessmentKind ?? null,
      preAssessmentId: quiz.preAssessmentId ?? null,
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

// 서버 설정 기본값과 같은 결과 판단 기준 (application.yaml app.quiz.assessment)
const MIN_GRADED_QUESTIONS = 3;
const READY_RATE = 0.8;
const CONCEPT_MIN_RATE = 0.6;

// 체험 모드 채점 안내 (문제별). 실제 서비스는 맞지 않는 주관식과 서술형을 AI 모델이 판단한다
export const MOCK_SHORT_ANSWER_MESSAGE =
  '체험 모드에서는 AI가 채점하지 않아요. 인정하는 답과 똑같은지만 확인했어요.';
export const MOCK_ESSAY_MESSAGE =
  '체험 모드에서는 AI가 채점하지 않아요. 기준마다 미리 정해 둔 핵심 낱말이 답에 있는지만 보고 점수를 매겼어요.';

// 서술형 예시 채점: 기준의 낱말 묶음을 모두 채우면 충족(만점), 일부면 부분 충족(절반), 없으면 미충족
function gradeRubric(question: MockQuestion, text: string | null) {
  const answer = text ? normalize(text) : '';
  return (question.rubric ?? []).map((item) => {
    const groups = item.groups ?? [];
    const hit = answer
      ? groups.filter((group) =>
          group.some((word) => answer.includes(normalize(word))),
        ).length
      : 0;
    const level: RubricLevel =
      groups.length > 0 && hit === groups.length
        ? 'met'
        : hit > 0
          ? 'partial'
          : 'not_met';
    const earned =
      level === 'met'
        ? item.points
        : level === 'partial'
          ? Math.floor(item.points / 2)
          : 0;
    return {
      criterion: item.criterion,
      points: item.points,
      earned,
      level,
      agreeCount: 0,
      judgedCount: 0,
      aiReason: null,
    };
  });
}

function gradeQuestion(
  question: MockQuestion,
  answer: QuizAnswer | undefined,
): QuizResultItem {
  const type = typeOf(question);
  const maxScore = maxScoreOf(question);
  const text = answer?.text?.trim() || null;
  const rubric = type === 'essay' ? gradeRubric(question, text) : [];
  let score: number;
  let message: string | null = null;
  if (type === 'multiple_choice') {
    score = (answer?.choiceIndex ?? -1) === question.answerIndex ? maxScore : 0;
  } else if (type === 'short_answer') {
    const matched =
      text !== null &&
      (question.acceptedAnswers ?? []).some(
        (item) => normalize(item) === normalize(text),
      );
    score = matched ? maxScore : 0;
    if (text && !matched) message = MOCK_SHORT_ANSWER_MESSAGE;
  } else {
    score = rubric.reduce((sum, row) => sum + row.earned, 0);
    if (text) message = MOCK_ESSAY_MESSAGE;
  }
  return {
    questionId: question.id,
    type,
    choiceIndex: type === 'multiple_choice' ? (answer?.choiceIndex ?? -1) : -1,
    textAnswer: text,
    correct: maxScore > 0 && score === maxScore,
    correctChoiceIndex:
      type === 'multiple_choice' ? question.answerIndex : null,
    concepts: question.conceptIds.map((conceptId) => ({
      conceptId,
      name: CONCEPT_NAMES[conceptId] ?? conceptId,
    })),
    aiExplanation: question.aiExplanation || null,
    score,
    maxScore,
    // 체험 모드는 AI를 기다리지 않으므로 늘 채점이 끝난 상태다
    gradingStatus: 'graded',
    gradingMethod: type === 'multiple_choice' ? 'code' : 'match',
    gradingMessage: message,
    aiCalledCount: 0,
    aiJudgedCount: 0,
    acceptedAnswers: question.acceptedAnswers ?? [],
    aiModelAnswer: type === 'essay' ? (question.modelAnswer ?? null) : null,
    rubric,
    aiFeedback: null,
    bloomLevel: question.bloomLevel ?? null,
    aiObjective: question.objective ?? null,
    source: question.source ?? null,
  };
}

const rateOf = (score: number, maxScore: number) =>
  maxScore > 0 ? Math.round((score * 100) / maxScore) : null;

// 서버 QuizAssessor.byConcept와 같은 집계 (문제 하나가 개념 여럿에 걸리면 개념마다 센다)
function byConceptOf(results: QuizResultItem[]): QuizConceptStat[] {
  const stats = new Map<string, QuizConceptStat>();
  for (const item of results) {
    for (const concept of item.concepts) {
      const stat = stats.get(concept.conceptId) ?? {
        conceptId: concept.conceptId,
        name: concept.name,
        questionCount: 0,
        gradedCount: 0,
        correctCount: 0,
        score: 0,
        maxScore: 0,
        pendingCount: 0,
        reviewCount: 0,
        weak: false,
      };
      stat.questionCount += 1;
      stat.gradedCount += 1;
      stat.correctCount += item.correct ? 1 : 0;
      stat.score += item.score;
      stat.maxScore += item.maxScore;
      stats.set(concept.conceptId, stat);
    }
  }
  return [...stats.values()].map((stat) => ({
    ...stat,
    weak: stat.maxScore > 0 && stat.score / stat.maxScore < CONCEPT_MIN_RATE,
  }));
}

function byTypeOf(results: QuizResultItem[]) {
  const types: QuestionType[] = ['multiple_choice', 'short_answer', 'essay'];
  return types
    .map((type) => {
      const items = results.filter((item) => item.type === type);
      return {
        type,
        questionCount: items.length,
        gradedCount: items.length,
        score: items.reduce((sum, item) => sum + item.score, 0),
        maxScore: items.reduce((sum, item) => sum + item.maxScore, 0),
      };
    })
    .filter((stat) => stat.questionCount > 0);
}

// 서버 QuizAssessor.assess와 같은 규칙의 결과 판단과 근거 문장
function assess(results: QuizResultItem[]): QuizResult['assessment'] {
  const byConcept = byConceptOf(results);
  const graded = results.length;
  const score = results.reduce((sum, item) => sum + item.score, 0);
  const maxScore = results.reduce((sum, item) => sum + item.maxScore, 0);
  const weak = byConcept.filter((stat) => stat.weak).map((stat) => stat.name);
  const reasons: string[] = [];
  const needsCheck = graded < MIN_GRADED_QUESTIONS;
  if (needsCheck) {
    reasons.push(
      `채점이 끝난 문제가 ${graded}개라 판단하기에 적어요 (${MIN_GRADED_QUESTIONS}개 이상 필요).`,
    );
  }
  if (maxScore > 0) {
    reasons.push(
      `채점이 끝난 문제의 득점은 ${score}/${maxScore}점(${rateOf(score, maxScore)}%)이에요.`,
    );
  }
  if (weak.length > 0) {
    reasons.push(
      `득점률이 ${CONCEPT_MIN_RATE * 100}%보다 낮은 개념: ${weak.join(', ')}`,
    );
  }
  const rate = maxScore === 0 ? 0 : score / maxScore;
  return {
    status: needsCheck
      ? 'needs_check'
      : rate >= READY_RATE && weak.length === 0
        ? 'ready'
        : 'not_ready',
    reasons,
    byType: byTypeOf(results),
    byConcept,
  };
}

// 서버가 할 채점을 코드로 흉내 낸다 (AI는 부르지 않는다). 확인 퀴즈면 결과를 개념 학습 기록에 더한다
export function mockSubmitQuiz(
  id: number,
  answers: QuizAnswer[],
): Promise<QuizResult> {
  try {
    const quiz = findQuiz(id);
    const results = quiz.questions.map((question) =>
      gradeQuestion(
        question,
        answers.find((item) => item.questionId === question.id),
      ),
    );
    const sources = quiz.questions.flatMap((question) =>
      question.source ? [question.source.check] : [],
    );
    const score = results.reduce((sum, item) => sum + item.score, 0);
    const maxScore = results.reduce((sum, item) => sum + item.maxScore, 0);
    const result: QuizResult = {
      submissionId: Date.now(),
      submittedAt: new Date().toISOString(),
      correctCount: results.filter((item) => item.correct).length,
      totalCount: results.length,
      score,
      maxScore,
      pendingCount: 0,
      reviewCount: 0,
      mode: quiz.mode ?? null,
      results,
      assessment: assess(results),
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
    if (quiz.checkTopic) {
      recordMockCheckAttempt(
        quiz.checkTopic.materialId,
        quiz.checkTopic.topicId,
        {
          quizId: id,
          gradedCount: results.length,
          score,
          maxScore,
          waitingCount: 0,
        },
      );
    }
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

export const NO_EXAMPLE_QUIZ_MESSAGE =
  "체험에서는 '색채학 기초'와 '한국사' 과목만 예시 문제가 있어요. 실제 서비스에서는 이 과목의 개념으로 AI가 문제를 만들어요.";

// 고른 개념에서 유형을 번갈아 가며 count개를 고른다. 같은 유형 안에서는 개념을 돌아가며 고르고,
// offset(퀴즈 id)만큼 시작점을 옮겨 연달아 만든 퀴즈가 같은 문제로 시작하지 않게 한다.
// 은행이 모자라면 있는 만큼만 고른다
export function pickBankQuestions(
  concepts: BankConcept[],
  types: QuestionType[],
  count: number,
  offset: number,
): { concept: BankConcept; question: BankQuestion }[] {
  const queues = types.map((type) => {
    const byConcept = concepts.map((concept) =>
      concept.questions.filter((question) => question.type === type),
    );
    const depth = Math.max(0, ...byConcept.map((list) => list.length));
    const pool: { concept: BankConcept; question: BankQuestion }[] = [];
    for (let i = 0; i < depth; i++) {
      concepts.forEach((concept, index) => {
        const question = byConcept[index][i];
        if (question) pool.push({ concept, question });
      });
    }
    const start = pool.length > 0 ? offset % pool.length : 0;
    return [...pool.slice(start), ...pool.slice(0, start)];
  });
  const picked: { concept: BankConcept; question: BankQuestion }[] = [];
  while (picked.length < count && queues.some((queue) => queue.length > 0)) {
    for (const queue of queues) {
      const next = queue.shift();
      if (next && picked.length < count) picked.push(next);
    }
  }
  return picked;
}

function toMockQuestion(
  quizId: number,
  index: number,
  concept: BankConcept,
  question: BankQuestion,
): MockQuestion {
  return {
    id: quizId * 100 + index + 1,
    type: question.type,
    text: question.text,
    choices: question.choices ?? [],
    answerIndex: question.answerIndex ?? -1,
    acceptedAnswers: question.acceptedAnswers,
    rubric: question.rubric,
    modelAnswer: question.modelAnswer,
    conceptIds: [concept.conceptId],
    aiExplanation: question.explanation,
    bloomLevel: question.bloomLevel,
  };
}

interface BankQuizSpec {
  courseId: number;
  types: QuestionType[];
  count: number;
  // 개념 id나 이름 중 하나로 고른다. 맞는 개념이 없으면 과목의 모든 개념
  conceptIds?: string[];
  conceptNames?: string[];
  // 확인 퀴즈: 이 개념만 (은행에 없으면 오류)
  checkConceptId?: string;
  title: (subject: string, concepts: BankConcept[]) => string;
}

// 예시 문제 은행에서 퀴즈 문제를 고른다
function questionsFromBank(quizId: number, spec: BankQuizSpec) {
  const bank = QUIZ_BANK[spec.courseId];
  if (!bank) throw new ApiError(NO_EXAMPLE_QUIZ_MESSAGE, 400);
  let concepts: BankConcept[];
  if (spec.checkConceptId) {
    concepts = bank.concepts.filter(
      (concept) => concept.conceptId === spec.checkConceptId,
    );
    if (concepts.length === 0) {
      throw new ApiError('체험 모드에는 이 개념의 예시 문제가 없어요.', 400);
    }
  } else {
    const chosen = bank.concepts.filter(
      (concept) =>
        spec.conceptIds?.includes(concept.conceptId) ||
        spec.conceptNames?.includes(concept.name),
    );
    concepts = chosen.length > 0 ? chosen : bank.concepts;
  }
  const types: QuestionType[] =
    spec.types.length > 0 ? spec.types : ['multiple_choice'];
  const questions = pickBankQuestions(concepts, types, spec.count, quizId).map(
    ({ concept, question }, index) =>
      toMockQuestion(quizId, index, concept, question),
  );
  const allChosen = concepts.length === bank.concepts.length;
  return {
    questions,
    title: spec.title(bank.subject, allChosen ? [] : concepts),
  };
}

// 고른 개념이 있으면 "빛의 삼원색·색의 삼원색 외 1개", 없으면 과목 이름
function conceptLabel(subject: string, concepts: BankConcept[]) {
  if (concepts.length === 0) return subject;
  const names = concepts.map((concept) => concept.name);
  return names.length > 2
    ? `${names.slice(0, 2).join('·')} 외 ${names.length - 2}개`
    : names.join('·');
}

function saveNewQuiz(quiz: MockQuiz) {
  saveCreated([quiz, ...loadCreated()]);
}

// 목업은 AI를 부르지 않는다. 과목·개념·유형·개수에 맞춰 예시 문제 은행에서 고르고,
// AI가 만든 것처럼 보이지 않게 제목에 "(목업)"을 붙인다
export function mockCreateQuiz(input: QuizCreateInput): Promise<Quiz> {
  try {
    const id = nextCreatedQuizId(allQuizzes());
    const checkConceptId =
      input.checkConceptId && input.materialId
        ? input.checkConceptId
        : undefined;
    const checkName = checkConceptId
      ? (mockMaterialsSnapshot()
          .find((material) => material.id === input.materialId)
          ?.concepts.find((concept) => concept.conceptId === checkConceptId)
          ?.name ??
        CONCEPT_NAMES[checkConceptId] ??
        checkConceptId)
      : null;
    const { questions, title } = questionsFromBank(id, {
      courseId: input.courseId,
      types: input.questionTypes,
      count: input.questionCount,
      conceptNames: input.concepts,
      checkConceptId,
      title: (subject, concepts) =>
        checkName
          ? `${checkName} 확인 퀴즈 (체험 예시)`
          : `${conceptLabel(subject, concepts)} 퀴즈 (체험 예시)`,
    });
    saveNewQuiz({
      id,
      title,
      courseId: input.courseId,
      materialId: input.materialId ?? null,
      mode: input.mode,
      difficulty: input.difficulty,
      mockExam: input.mockExam ?? false,
      bloomTargets: input.bloomLevels,
      checkTopic:
        checkConceptId && input.materialId
          ? {
              materialId: input.materialId,
              topicId: checkConceptId,
              name: checkName ?? checkConceptId,
            }
          : null,
      questions,
    });
    if (checkConceptId && input.materialId) {
      markMockOpenCheckQuiz(input.materialId, checkConceptId, id);
    }
    return mockGetQuiz(id);
  } catch (error) {
    return Promise.reject(error);
  }
}

// 목업은 AI를 부르지 않으므로 만들기 요청은 바로 끝난 것으로 본다
export function mockGetGenerationStatus(requestKey: string) {
  void requestKey;
  return Promise.reject(
    new ApiError('퀴즈 만들기 요청을 찾을 수 없어요.', 404),
  );
}

// 서버 AssessmentService와 같은 기본값과 문구
const ASSESSMENT_DEFAULT_TYPES: QuestionType[] = [
  'multiple_choice',
  'short_answer',
];
const ASSESSMENT_DEFAULT_COUNT = 6;
const NO_PRE_ASSESSMENT_MESSAGE =
  '이 자료로 먼저 사전평가를 만들어 주세요. 사후평가는 사전평가와 같은 개념으로 만들어요.';
const NO_COURSE_MESSAGE =
  '과목에 연결된 자료로만 평가를 만들 수 있어요. 자료를 과목에 연결해 주세요.';

// 목업은 AI를 부르지 않는다. 고른 자료의 개념으로 예시 문제 은행에서 고른다.
// 사후평가는 가장 최근 사전평가와 같은 유형·문항 수·난이도로 만든다
export function mockCreateAssessment(input: AssessmentCreateInput) {
  try {
    const material = mockMaterialsSnapshot().find(
      (item) => item.id === input.materialId,
    );
    if (!material) throw new ApiError('자료를 찾을 수 없어요.', 404);
    if (material.courseId === null) throw new ApiError(NO_COURSE_MESSAGE, 400);
    const pre =
      input.kind === 'post'
        ? loadCreated().find(
            (quiz) =>
              quiz.assessmentKind === 'pre' && quiz.materialId === material.id,
          )
        : undefined;
    // 체험에서 만든 사전평가가 없으면 예시 사전평가(자료 1·2)를 잇는다 (기본 유형·문항 수)
    const examplePre =
      input.kind === 'post' && !pre
        ? EXAMPLE_BY_MATERIAL[material.id]?.pre
        : undefined;
    if (input.kind === 'post' && !pre && !examplePre) {
      throw new ApiError(NO_PRE_ASSESSMENT_MESSAGE, 409);
    }
    const types = pre
      ? [...new Set(pre.questions.map(typeOf))]
      : examplePre
        ? ASSESSMENT_DEFAULT_TYPES
        : (input.questionTypes ?? ASSESSMENT_DEFAULT_TYPES);
    const count = pre
      ? pre.questions.length
      : (examplePre?.questionCount ??
        input.questionCount ??
        ASSESSMENT_DEFAULT_COUNT);
    const difficulty = pre
      ? (pre.difficulty ?? null)
      : examplePre
        ? 'medium'
        : (input.difficulty ?? null);
    const id = nextCreatedQuizId(allQuizzes());
    const label = input.kind === 'pre' ? '사전평가' : '사후평가';
    const { questions, title } = questionsFromBank(id, {
      courseId: material.courseId,
      types,
      count,
      conceptIds: material.concepts.map((concept) => concept.conceptId),
      title: () => `${material.title} · ${label} (체험 예시)`,
    });
    saveNewQuiz({
      id,
      title,
      courseId: material.courseId,
      materialId: material.id,
      mode: input.mode ?? 'self_development',
      difficulty,
      assessmentKind: input.kind,
      preAssessmentId: pre?.id ?? examplePre?.quizId ?? null,
      questions,
    });
    return mockGetQuiz(id);
  } catch (error) {
    return Promise.reject(error);
  }
}

interface ComparisonSide {
  // 사후평가가 가리키는 사전평가 id (예시 사전평가는 예시 퀴즈 id)
  assessmentId: number;
  materialId: number | null;
  snapshot: AssessmentSnapshot;
  // 개념별 채점된 점수 (응시하지 않았으면 비어 있다)
  stats: Map<string, { score: number; maxScore: number }>;
  names: [string, string][];
  done: boolean;
}

const snapshotOf = (
  quiz: MockQuiz,
  result: QuizResult | null,
): AssessmentSnapshot => ({
  quizId: quiz.id,
  title: quiz.title,
  submissionId: result?.submissionId ?? null,
  submittedAt: result?.submittedAt ?? null,
  questionCount: quiz.questions.length,
  gradedCount: result?.totalCount ?? 0,
  score: result?.score ?? 0,
  maxScore: result?.maxScore ?? 0,
  pendingCount: 0,
  reviewCount: 0,
});

function sideOf(quiz: MockQuiz, result: QuizResult | null): ComparisonSide {
  const names = new Map<string, string>();
  quiz.questions.forEach((question) =>
    question.conceptIds.forEach((conceptId) => {
      if (!names.has(conceptId)) {
        names.set(conceptId, CONCEPT_NAMES[conceptId] ?? conceptId);
      }
    }),
  );
  return {
    assessmentId: quiz.id,
    materialId: quiz.materialId,
    snapshot: snapshotOf(quiz, result),
    stats: new Map(
      (result?.assessment.byConcept ?? []).map((stat) => [
        stat.conceptId,
        { score: stat.score, maxScore: stat.maxScore },
      ]),
    ),
    names: [...names],
    done: result !== null,
  };
}

// 예시 사전평가(자료 1·2)를 사전 쪽으로 쓴다
function exampleSide(
  materialId: number,
  example: AssessmentComparison,
): ComparisonSide | null {
  if (!example.pre) return null;
  const stats = new Map<string, { score: number; maxScore: number }>();
  for (const concept of example.concepts) {
    if (concept.preScore !== null && concept.preMaxScore !== null) {
      stats.set(concept.conceptId, {
        score: concept.preScore,
        maxScore: concept.preMaxScore,
      });
    }
  }
  return {
    assessmentId: example.pre.quizId,
    materialId,
    snapshot: example.pre,
    stats,
    names: example.concepts.map((concept) => [concept.conceptId, concept.name]),
    done: true,
  };
}

// 서버 AssessmentService.status와 같은 규칙
function deltaStatus(
  before: number | null,
  after: number | null,
  delta: number | null,
  postDone: boolean,
): ConceptDeltaStatus {
  const min = CONCEPT_MIN_RATE * 100;
  if (!postDone) {
    return before === null ? 'not_taken' : before < min ? 'weak' : 'ok';
  }
  if (after === null) return 'not_taken';
  if (after < min) return 'still_weak';
  if (delta === null || delta === 0) return delta === null ? 'ok' : 'unchanged';
  return delta > 0 ? 'improved' : 'declined';
}

// 체험 중 만든 사전·사후평가로 서버 AssessmentService.compare와 같은 규칙의 비교를 만든다.
// 체험에서 만든 사전평가가 없으면 예시 사전평가(자료 1·2)에 체험에서 낸 사후평가를 잇는다. 둘 다 없으면 null
function demoComparison(target: {
  courseId?: number;
  materialId?: number;
}): AssessmentComparison | null {
  const created = loadCreated();
  const results = getResults();
  // 최신 순. 제출한 평가가 있으면 그중 최신, 없으면 가장 최근 평가
  const pickSubmittedFirst = (list: MockQuiz[]) =>
    list.find((quiz) => results[quiz.id]) ?? list[0] ?? null;
  const demoPre = pickSubmittedFirst(
    created.filter(
      (quiz) =>
        quiz.assessmentKind === 'pre' &&
        (target.materialId !== undefined
          ? quiz.materialId === target.materialId
          : quiz.courseId === target.courseId),
    ),
  );
  const exampleMaterialId =
    target.materialId ??
    (target.courseId === EXAMPLE_ASSESSMENT_COURSE_ID
      ? COLOR_PRIMARIES_MATERIAL_ID
      : undefined);
  const example =
    exampleMaterialId === undefined
      ? undefined
      : EXAMPLE_BY_MATERIAL[exampleMaterialId];
  const pre = demoPre
    ? sideOf(demoPre, results[demoPre.id] ?? null)
    : example && exampleMaterialId !== undefined
      ? exampleSide(exampleMaterialId, example)
      : null;
  if (!pre) return null;
  const postQuiz = pickSubmittedFirst(
    created.filter(
      (quiz) =>
        quiz.assessmentKind === 'post' &&
        quiz.preAssessmentId === pre.assessmentId &&
        quiz.materialId === pre.materialId,
    ),
  );
  // 예시 사전평가에 이은 사후평가가 없거나, 아직 안 풀었는데 예시 사후평가가 있으면 예시를 그대로 보여 준다
  if (!demoPre && (!postQuiz || (!results[postQuiz.id] && example?.post))) {
    return null;
  }
  const post = postQuiz ? sideOf(postQuiz, results[postQuiz.id] ?? null) : null;
  const postDone = post?.done ?? false;
  const names = new Map(pre.names);
  post?.names.forEach(([id, name]) => {
    if (!names.has(id)) names.set(id, name);
  });
  const concepts: AssessmentConceptDelta[] = [...names].map(
    ([conceptId, name]) => {
      const before = pre.done ? pre.stats.get(conceptId) : undefined;
      const after = postDone ? post?.stats.get(conceptId) : undefined;
      const beforeRate = before ? rateOf(before.score, before.maxScore) : null;
      const afterRate = after ? rateOf(after.score, after.maxScore) : null;
      const delta =
        beforeRate === null || afterRate === null
          ? null
          : afterRate - beforeRate;
      return {
        conceptId,
        name,
        preScore: before?.score ?? null,
        preMaxScore: before?.maxScore ?? null,
        postScore: after?.score ?? null,
        postMaxScore: after?.maxScore ?? null,
        delta,
        status: deltaStatus(beforeRate, afterRate, delta, postDone),
      };
    },
  );
  const preRate = pre.done
    ? rateOf(pre.snapshot.score, pre.snapshot.maxScore)
    : null;
  const postRate =
    post && postDone
      ? rateOf(post.snapshot.score, post.snapshot.maxScore)
      : null;
  const material = mockMaterialsSnapshot().find(
    (item) => item.id === pre.materialId,
  );
  return {
    basis: '최신 사전평가와 그 사후평가를 비교해요.',
    material: material ? { id: material.id, title: material.title } : null,
    pre: pre.snapshot,
    post: post?.snapshot ?? null,
    overallDelta:
      preRate === null || postRate === null ? null : postRate - preRate,
    concepts,
    comparability: {
      sameConcepts: true,
      sameQuestionCount: true,
      sameQuestionTypes: true,
      sameDifficulty: true,
      notes: post
        ? [
            demoPre
              ? '체험 모드는 예시 문제 은행에서 골라, 사후평가에 사전평가와 같은 문제가 섞일 수 있어요.'
              : '사전평가는 미리 넣어 둔 예시 기록이고, 사후평가는 체험 중 예시 문제 은행에서 골라 푼 결과예요.',
          ]
        : ['아직 사후평가가 없어 사전평가 결과만 보여 줘요.'],
    },
  };
}

// 목업 비교 (체험 중 만든 평가가 없을 때의 예시 데이터)
// 예시 사전·사후평가 비교가 있는 과목
const EXAMPLE_ASSESSMENT_COURSE_ID = 1;

export function mockGetAssessmentComparison(target: {
  courseId?: number;
  materialId?: number;
}): Promise<AssessmentComparison> {
  // 체험 중 만든 사전평가가 있으면 그 결과로 비교한다
  const demo = demoComparison(target);
  if (demo) return mockDelay(demo);
  // 예시 비교는 색채학 기초 과목의 것이라 다른 과목·자료에는 "아직 사전평가가 없어요"로 보여 준다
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
  // 빛과 색 필기(자료 1)는 사전평가만 본 상태다 (커리큘럼 STEP 1 "7/12점", STEP 4 "사후평가 아직"과 같다)
  if (target.materialId === CURRICULUM_MATERIAL_ID) {
    return mockDelay(CURRICULUM_PRE_ONLY);
  }
  // 과목 전체(대시보드)는 가장 최근 사전평가인 색의 삼원색 연습문제 풀이(자료 2)의 사전·사후 비교를 보여 준다
  return mockDelay(COLOR_PRIMARIES_COMPARISON);
}

// 커리큘럼이 기준으로 삼는 자료 (mocks/curriculum.ts의 첫 자료, 사전평가 11/1)
const CURRICULUM_MATERIAL_ID = 1;
// 과목 비교의 기준이 되는 예시 자료 (색의 삼원색 연습문제 풀이, 사전 11/2 → 사후 11/3)
const COLOR_PRIMARIES_MATERIAL_ID = 2;

const CURRICULUM_PRE_ONLY: AssessmentComparison = {
  basis: '최신 사전평가와 그 사후평가를 비교해요.',
  material: { id: 1, title: '빛과 색 필기' },
  pre: {
    quizId: 1,
    title: '빛과 색 필기 · 사전평가',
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
    preOnly('light-primaries', '빛의 삼원색', 1),
    preOnly('complementary', '보색', 3),
    preOnly('achromatic', '무채색', 2),
    preOnly('color-primaries', '색의 삼원색', 1),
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

// 색의 삼원색 연습문제 풀이(자료 2): 11/2 사전평가 → 11/3 사후평가. 커리큘럼(자료 1)보다 뒤에 본 평가라 과목 비교의 기준이 된다
const COLOR_PRIMARIES_COMPARISON: AssessmentComparison = {
  basis: '최신 사전평가와 그 사후평가를 비교해요.',
  material: { id: 2, title: '색의 삼원색 연습문제 풀이' },
  pre: {
    quizId: 1,
    title: '색의 삼원색 연습문제 풀이 · 사전평가',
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
    title: '색의 삼원색 연습문제 풀이 · 사후평가',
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
      conceptId: 'color-primaries',
      name: '색의 삼원색',
      preScore: 3,
      preMaxScore: 6,
      postScore: 5,
      postMaxScore: 6,
      delta: 33,
      status: 'improved',
    },
  ],
};

// 예시 사전평가가 있는 자료 → 예시 비교
const EXAMPLE_BY_MATERIAL: Record<number, AssessmentComparison> = {
  [CURRICULUM_MATERIAL_ID]: CURRICULUM_PRE_ONLY,
  [COLOR_PRIMARIES_MATERIAL_ID]: COLOR_PRIMARIES_COMPARISON,
};

export function mockGetQuizAiStatus() {
  return mockDelay({
    available: false,
    generation: null,
    grading: [],
    message:
      '체험 모드에서는 AI를 쓰지 않아요. 미리 만든 예시 문제에서 골라 보여 드려요.',
    materialContentEnabled: false,
  });
}
