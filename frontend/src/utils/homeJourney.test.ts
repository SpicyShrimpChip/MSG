import { describe, expect, it } from 'vitest';
import type {
  Course,
  Curriculum,
  CurriculumFlow,
  CurriculumStep,
  FlowAssessment,
  LatestAnalysis,
} from '@/types';
import { courseJourney, sortJourneys, type CourseJourney } from './homeJourney';

const today = new Date(2026, 11, 7, 10);

const course = (over: Partial<Course> = {}): Course => ({
  id: 1,
  name: '색채학 기초',
  semester: '2026-2',
  keywords: ['색의 삼원색'],
  examDate: null,
  ...over,
});

const assessment = (over: Partial<FlowAssessment> = {}): FlowAssessment => ({
  status: 'none',
  quizId: null,
  score: null,
  maxScore: null,
  rate: null,
  pendingCount: 0,
  submittedAt: null,
  ...over,
});

const curriculum = (
  over: {
    materials?: Curriculum['materials'];
    steps?: CurriculumStep[];
    flow?: Partial<CurriculumFlow>;
  } = {},
): Curriculum =>
  ({
    courseId: 1,
    courseName: '색채학 기초',
    learningPurpose: '',
    recommendedMode: 'exam_prep',
    steps: over.steps ?? [],
    materials: over.materials ?? [],
    aiSuggestions: [],
    flow: {
      currentStep: 'pre_test',
      stages: [],
      conceptSource: 'course',
      assessmentMaterial: null,
      preTest: assessment(),
      concepts: [],
      postTest: assessment(),
      overallDelta: null,
      progress: { lastStudiedAt: null },
      ...over.flow,
    },
  }) as unknown as Curriculum;

const noAnalysis: LatestAnalysis = { run: null, lastAttempt: null };
const analyzed = {
  run: { createdAt: '2026-12-05T10:00:00Z' },
  lastAttempt: null,
} as unknown as LatestAnalysis;

const material = [{ id: 7, title: '빛과 색 필기' }];

describe('courseJourney', () => {
  it('자료도 분석도 없으면 1단계, 두 갈래로 시작한다', () => {
    const j = courseJourney(
      { course: course(), curriculum: curriculum(), latest: noAnalysis },
      today,
    );
    expect(j.step).toBe(1);
    expect(j.todo.action).toBe('start');
  });

  it('자료만 있고 진단 전이면 2단계, 사전평가를 만들게 한다', () => {
    const j = courseJourney(
      {
        course: course(),
        curriculum: curriculum({
          materials: material,
          flow: { assessmentMaterial: material[0] },
        }),
        latest: noAnalysis,
      },
      today,
    );
    expect(j.step).toBe(2);
    expect(j.todo.action).toEqual({
      label: '사전평가 만들기',
      to: '/assessments?materialId=7',
    });
  });

  it('분석이 진행 중이면 2단계에서 분석 화면으로 보낸다', () => {
    const j = courseJourney(
      {
        course: course(),
        curriculum: curriculum(),
        latest: {
          run: null,
          lastAttempt: { status: 'running', startedAt: '2026-12-07T00:00:00Z' },
        } as unknown as LatestAnalysis,
      },
      today,
    );
    expect(j.step).toBe(2);
    expect(j.todo.action).toEqual({
      label: '분석 보기',
      to: '/analysis?courseId=1',
    });
  });

  it('대화 분석이 있으면 사전평가 없이도 3단계, 공부 순서 첫 개념의 퀴즈로 보낸다', () => {
    const step = {
      concept: '색의 삼원색',
      reasons: ['대화 분석상 보완이 필요해요'],
      actions: [
        { type: 'review_quiz', label: '복습 퀴즈 풀기', quizMode: 'exam_prep' },
      ],
    } as unknown as CurriculumStep;
    const j = courseJourney(
      {
        course: course(),
        curriculum: curriculum({ steps: [step] }),
        latest: analyzed,
      },
      today,
    );
    expect(j.step).toBe(3);
    expect(j.todo.title).toBe('색의 삼원색부터 공부해요');
    expect(j.todo.detail).toBe('대화 분석상 보완이 필요해요');
    expect(j.todo.action).toMatchObject({ label: '복습 퀴즈 풀기' });
    expect((j.todo.action as { to: string }).to).toContain('/quizzes/new?');
  });

  it('커리큘럼이 사후평가 차례면 4단계, 만든 평가가 있으면 풀게 한다', () => {
    const j = courseJourney(
      {
        course: course(),
        curriculum: curriculum({
          materials: material,
          flow: {
            currentStep: 'post_test',
            preTest: assessment({
              status: 'submitted',
              submittedAt: '2026-12-01T00:00:00Z',
            }),
            postTest: assessment({ status: 'not_submitted', quizId: 42 }),
          },
        }),
        latest: noAnalysis,
      },
      today,
    );
    expect(j.step).toBe(4);
    expect(j.todo.action).toEqual({
      label: '사후평가 풀기',
      to: '/quizzes/42',
    });
  });

  it('사후평가까지 마치면 done, 향상 폭을 적는다', () => {
    const j = courseJourney(
      {
        course: course(),
        curriculum: curriculum({
          materials: material,
          flow: {
            currentStep: 'done',
            preTest: assessment({ status: 'submitted' }),
            overallDelta: 12.5,
          },
        }),
        latest: noAnalysis,
      },
      today,
    );
    expect(j.step).toBe('done');
    expect(j.todo.detail).toBe('사전평가보다 12.5%p 올랐어요.');
  });

  it('남은 날과 최근 공부 시각을 센다', () => {
    const j = courseJourney(
      {
        course: course({ examDate: '2026-12-11' }),
        curriculum: curriculum({
          flow: {
            progress: { lastStudiedAt: '2026-12-06T09:00:00Z' } as never,
          },
        }),
        latest: analyzed,
      },
      today,
    );
    expect(j.daysLeft).toBe(4);
    expect(j.lastActivity).toBe('2026-12-06T09:00:00Z');
  });
});

describe('sortJourneys', () => {
  const j = (
    id: number,
    daysLeft: number | null,
    over: Partial<CourseJourney> = {},
  ): CourseJourney => ({
    course: course({ id }),
    step: 3,
    todo: { title: '', detail: '', action: 'start' },
    daysLeft,
    lastActivity: null,
    ...over,
  });

  it('시험 가까운 순 → 날짜 없거나 지난 과목은 최근 공부 순 → 마친 과목은 맨 아래', () => {
    const sorted = sortJourneys([
      j(1, null, { lastActivity: '2026-12-01T00:00:00Z' }),
      j(2, 9),
      j(3, -2, { lastActivity: '2026-12-06T00:00:00Z' }),
      j(4, 0, { step: 'done' }),
      j(5, 4),
      j(6, 0),
    ]);
    expect(sorted.map((item) => item.course.id)).toEqual([6, 5, 2, 3, 1, 4]);
  });
});
