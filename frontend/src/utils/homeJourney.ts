// 홈 "오늘 할 일": 과목마다 지금 단계(시작 → 진단 → 공부 → 확인)와 할 일 하나를 정하고, 시험이 가까운 순으로 늘어놓는다.
// 단계는 서버가 준 사실(올린 자료, 분석 결과, 커리큘럼 흐름)로만 정한다. AI 판단을 쓰지 않는다.
// 진단·공부·확인은 맞춤 커리큘럼의 4단계(사전평가 → 개념 학습 → 확인 퀴즈 → 사후평가)를 크게 묶은 것이다
import type { Course, Curriculum, LatestAnalysis } from '@/types';
import { conceptQuizLink } from './conceptStudy';
import { daysUntil } from './examDate';

export type JourneyStep = 1 | 2 | 3 | 4;

export const JOURNEY_STEPS: {
  step: JourneyStep;
  title: string;
  hint: string;
}[] = [
  { step: 1, title: '시작', hint: '대화나 자료 넣기' },
  { step: 2, title: '진단', hint: '강점·약점 보기' },
  { step: 3, title: '공부', hint: '부족한 개념부터' },
  // "확인"은 커리큘럼의 "확인 퀴즈"와 겹쳐 마지막 단계는 "마무리"로 부른다
  { step: 4, title: '마무리', hint: '사후평가' },
];

export interface JourneyTodo {
  title: string;
  detail: string;
  // 누를 곳. start면 대화 가져오기·자료 올리기 두 갈래를 보여 준다
  action: { label: string; to: string } | 'start';
}

export interface CourseJourney {
  course: Course;
  // done: 사후평가까지 마침(접어서 보여 준다)
  step: JourneyStep | 'done';
  todo: JourneyTodo;
  // 시험까지 남은 날. 날짜가 없으면 null, 지났으면 음수
  daysLeft: number | null;
  // 가장 최근에 이 과목을 공부한 시각(ISO). 없으면 null
  lastActivity: string | null;
}

export interface CourseJourneyInput {
  course: Course;
  curriculum: Curriculum;
  latest: LatestAnalysis;
}

export function courseJourney(
  { course, curriculum, latest }: CourseJourneyInput,
  today: Date = new Date(),
): CourseJourney {
  const base = {
    course,
    daysLeft: daysUntil(course.examDate, today),
    lastActivity: lastActivity(curriculum, latest),
  };
  const { flow } = curriculum;
  const analyzed = latest.run !== null;
  const analyzing = latest.lastAttempt?.status === 'running';
  const dashboard = `/analysis?courseId=${course.id}`;
  const curriculumLink = `/curriculum?courseId=${course.id}`;

  // 1. 시작: 올린 자료도 분석도 없다
  if (curriculum.materials.length === 0 && !analyzed && !analyzing) {
    return {
      ...base,
      step: 1,
      todo: {
        title: '대화나 자료를 넣어요',
        detail:
          'AI와 나눈 대화가 있으면 가져오고, 없으면 필기나 정리 노트를 올려요.',
        action: 'start',
      },
    };
  }

  // 2. 진단: 대화 분석도 사전평가도 아직이다
  if (!analyzed && flow.preTest.status !== 'submitted') {
    if (analyzing) {
      return {
        ...base,
        step: 2,
        todo: {
          title: '대화를 분석하고 있어요',
          detail:
            '연결된 AI가 따로 판단하고 있어요. 끝나면 강점·약점을 볼 수 있어요.',
          action: { label: '분석 보기', to: dashboard },
        },
      };
    }
    if (flow.preTest.status === 'not_submitted' && flow.preTest.quizId) {
      return {
        ...base,
        step: 2,
        todo: {
          title: '사전평가를 풀어요',
          detail: '지금 아는 만큼만 풀면 돼요. 결과로 공부 순서를 정해요.',
          action: {
            label: '사전평가 풀기',
            to: `/quizzes/${flow.preTest.quizId}`,
          },
        },
      };
    }
    if (flow.assessmentMaterial) {
      return {
        ...base,
        step: 2,
        todo: {
          title: '사전평가로 지금 수준을 봐요',
          detail: `'${flow.assessmentMaterial.title}'에서 문제를 만들어요. 가져온 대화가 있으면 학습 분석으로도 진단할 수 있어요.`,
          action: {
            label: '사전평가 만들기',
            to: `/assessments?materialId=${flow.assessmentMaterial.id}`,
          },
        },
      };
    }
    return {
      ...base,
      step: 2,
      todo: {
        title: '가져온 대화를 분석해요',
        detail: '연결된 AI가 같은 기준으로 따로 판단해요.',
        action: { label: '분석 시작하러 가기', to: dashboard },
      },
    };
  }

  // 사후평가까지 마쳤다
  if (flow.currentStep === 'done') {
    const delta = flow.overallDelta;
    return {
      ...base,
      step: 'done',
      todo: {
        title: '사후평가까지 마쳤어요',
        detail:
          delta === null
            ? '사전·사후평가 결과를 비교해 볼 수 있어요.'
            : `사전평가보다 ${delta >= 0 ? `${delta}%p 올랐어요` : `${-delta}%p 내려갔어요`}.`,
        action: { label: '결과 보기', to: curriculumLink },
      },
    };
  }

  // 4. 확인: 커리큘럼이 사후평가 차례라고 한다
  if (flow.currentStep === 'post_test') {
    const { postTest } = flow;
    const action =
      postTest.status === 'not_submitted' && postTest.quizId
        ? { label: '사후평가 풀기', to: `/quizzes/${postTest.quizId}` }
        : flow.assessmentMaterial
          ? {
              label: '사후평가 만들기',
              to: `/assessments?materialId=${flow.assessmentMaterial.id}`,
            }
          : { label: '커리큘럼 보기', to: curriculumLink };
    return {
      ...base,
      step: 4,
      todo: {
        title: '사후평가로 확인해요',
        detail: '공부한 개념을 다시 풀어 얼마나 나아졌는지 봐요.',
        action,
      },
    };
  }

  // 3. 공부: 공부 순서의 첫 개념
  const first = curriculum.steps[0];
  if (!first) {
    return {
      ...base,
      step: 3,
      todo: {
        title: '공부할 개념을 정해요',
        detail: '과목에 키워드를 넣거나 자료를 올리면 공부 순서가 생겨요.',
        action: { label: '커리큘럼 보기', to: curriculumLink },
      },
    };
  }
  const quiz = first.actions.find((item) => item.quizMode);
  return {
    ...base,
    step: 3,
    todo: {
      title: `${first.concept}부터 공부해요`,
      detail: first.reasons[0] ?? '공부 순서의 첫 개념이에요.',
      action: quiz
        ? {
            label: quiz.label,
            to: conceptQuizLink(course.id, first.concept, quiz.quizMode!),
          }
        : { label: '커리큘럼 보기', to: curriculumLink },
    },
  };
}

function lastActivity(
  curriculum: Curriculum,
  latest: LatestAnalysis,
): string | null {
  const { flow } = curriculum;
  const times = [
    flow.progress.lastStudiedAt,
    flow.preTest.submittedAt,
    flow.postTest.submittedAt,
    latest.run?.createdAt,
    latest.lastAttempt?.startedAt,
  ].filter((time): time is string => !!time);
  if (times.length === 0) return null;
  return times.reduce((a, b) => (Date.parse(a) >= Date.parse(b) ? a : b));
}

// 홈에 늘어놓는 순서: 남은 과목은 시험이 가까운 순(오늘 포함), 그다음 날짜가 없거나 지난 과목은 최근에 공부한 순,
// 사후평가까지 마친 과목은 맨 아래. 맨 앞 과목을 크게 보여 준다
export function sortJourneys(journeys: CourseJourney[]): CourseJourney[] {
  const rank = (j: CourseJourney) =>
    j.step === 'done' ? 2 : j.daysLeft !== null && j.daysLeft >= 0 ? 0 : 1;
  const recent = (j: CourseJourney) =>
    j.lastActivity ? Date.parse(j.lastActivity) : 0;
  return [...journeys].sort(
    (a, b) =>
      rank(a) - rank(b) ||
      (rank(a) === 0 ? a.daysLeft! - b.daysLeft! : 0) ||
      recent(b) - recent(a) ||
      a.course.id - b.course.id,
  );
}
