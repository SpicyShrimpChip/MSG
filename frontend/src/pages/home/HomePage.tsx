import { Link } from 'react-router-dom';
import { useSuspenseQueries } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { analysisLatestKey, curriculumQuery, getLatestAnalysis } from '@/api';
import { AsyncBoundary, Button, Card, Disclosure } from '@/components';
import { useCourses, useMe } from '@/hooks';
import CourseForm from '@/pages/courses/components/CourseForm';
import type { Course } from '@/types';
import {
  JOURNEY_STEPS,
  cn,
  courseJourney,
  formatDday,
  sortJourneys,
  type CourseJourney,
  type JourneyStep,
  type JourneyTodo,
} from '@/utils';

// 로그인한 사람의 첫 화면. 과목마다 지금 단계(시작 → 진단 → 공부 → 확인)와 할 일 하나를 보여 주고,
// 시험이 가장 가까운 과목만 크게 둔다. 단계는 서버가 준 사실로만 정한다(utils/homeJourney.ts)

const stepTitle = (step: JourneyStep) => JOURNEY_STEPS[step - 1].title;

// ---------- 단계 막대 ----------

function JourneyStepper({ current }: { current: JourneyStep }) {
  return (
    <ol
      aria-label="공부 단계"
      className="grid grid-cols-2 gap-2 sm:grid-cols-4"
    >
      {JOURNEY_STEPS.map(({ step, title, hint }) => {
        const done = step < current;
        const now = step === current;
        return (
          <li
            key={step}
            aria-current={now ? 'step' : undefined}
            className={cn(
              'flex flex-col gap-0.5 rounded-xl border p-3',
              now
                ? 'border-primary bg-primary-soft'
                : done
                  ? 'border-dashed border-line'
                  : 'border-line bg-surface',
            )}
          >
            <span className="flex items-center gap-1.5 text-caption font-semibold text-ink-muted">
              {done && <Check size={14} aria-hidden="true" />}
              STEP {step}
              {done && <span className="sr-only">(완료)</span>}
            </span>
            <span
              className={cn(
                'font-semibold',
                now ? 'text-heading' : 'text-ink-soft',
              )}
            >
              {title}
            </span>
            <span className="text-caption text-ink-muted">{hint}</span>
          </li>
        );
      })}
    </ol>
  );
}

// ---------- 할 일 버튼 ----------

function TodoActions({ todo, small }: { todo: JourneyTodo; small?: boolean }) {
  const size = small ? 'md' : 'lg';
  if (todo.action === 'start') {
    return (
      <div className="flex flex-wrap gap-2">
        <Button
          to="/analysis/import"
          size={size}
          variant={small ? 'secondary' : 'primary'}
        >
          AI 대화 가져오기
        </Button>
        <Button to="/materials/upload" size={size} variant="secondary">
          자료 올리기
        </Button>
      </div>
    );
  }
  return (
    <Button
      to={todo.action.to}
      size={size}
      variant={small ? 'secondary' : 'primary'}
      className="self-start"
    >
      {todo.action.label}
    </Button>
  );
}

function Dday({
  daysLeft,
  strong,
}: {
  daysLeft: number | null;
  strong?: boolean;
}) {
  const label = formatDday(daysLeft);
  if (!label) return null;
  return (
    <span
      className={cn(
        'rounded-full px-2.5 py-0.5 text-caption font-semibold',
        strong
          ? 'bg-primary text-on-primary'
          : 'bg-surface-muted text-ink-soft',
      )}
    >
      <span className="sr-only">시험까지 </span>
      {label}
    </span>
  );
}

// ---------- 크게 보여 줄 과목 ----------

function FeaturedCourse({ journey }: { journey: CourseJourney }) {
  const { course, step, todo, daysLeft } = journey;
  return (
    <Card
      as="section"
      aria-label={`${course.name} 할 일`}
      className="flex flex-col gap-4 p-6"
    >
      <div className="flex items-center gap-2">
        <span className="font-semibold text-heading">{course.name}</span>
        {step !== 'done' && (
          <span className="text-caption text-ink-muted">
            · {step}단계 {stepTitle(step)}
          </span>
        )}
        <span className="ml-auto">
          <Dday daysLeft={daysLeft} strong />
        </span>
      </div>
      {step !== 'done' && <JourneyStepper current={step} />}
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-semibold text-heading">{todo.title}</h2>
        <p className="text-ink-soft">{todo.detail}</p>
      </div>
      <TodoActions todo={todo} />
    </Card>
  );
}

// ---------- 다른 과목 한 줄 ----------

function CourseRow({ journey }: { journey: CourseJourney }) {
  const { course, step, todo, daysLeft } = journey;
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
      <div className="flex min-w-28 flex-col gap-1">
        <span className="font-semibold text-heading">{course.name}</span>
        <span className="self-start">
          {formatDday(daysLeft) ? (
            <Dday daysLeft={daysLeft} />
          ) : (
            <span className="text-caption text-ink-muted">
              {course.examDate ? '시험 지남' : '시험 날짜 없음'}
            </span>
          )}
        </span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="text-caption text-ink-muted">
          {step === 'done' ? '모두 마침' : `${step}단계 ${stepTitle(step)}`}
        </span>
        <span className="text-ink">{todo.title}</span>
      </div>
      <TodoActions todo={todo} small />
    </li>
  );
}

// ---------- 과목이 있을 때 ----------

function Journeys({ courses }: { courses: Course[] }) {
  const results = useSuspenseQueries({
    queries: courses.flatMap((course) => [
      curriculumQuery(course.id),
      {
        queryKey: analysisLatestKey(course.id),
        queryFn: () => getLatestAnalysis(course.id),
      },
    ]),
  });
  const journeys = sortJourneys(
    courses.map((course, index) =>
      courseJourney({
        course,
        curriculum: results[index * 2].data as never,
        latest: results[index * 2 + 1].data as never,
      }),
    ),
  );
  const active = journeys.filter((journey) => journey.step !== 'done');
  const finished = journeys.filter((journey) => journey.step === 'done');
  const [featured, ...rest] = active.length > 0 ? active : finished;
  const others = active.length > 0 ? rest : [];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold tracking-tight text-heading">
          {active.length > 0
            ? `오늘은 ${featured.course.name}부터 해요`
            : '모든 과목을 한 바퀴 마쳤어요'}
        </h1>
        <p className="text-ink-soft">
          {featured.daysLeft !== null && featured.daysLeft >= 0
            ? '시험이 가장 가까운 과목이에요.'
            : '가장 최근에 공부한 과목이에요.'}
        </p>
      </div>

      <FeaturedCourse journey={featured} />

      {others.length > 0 && (
        <section
          aria-labelledby="home-other-courses"
          className="flex flex-col gap-3"
        >
          <h2
            id="home-other-courses"
            className="text-lg font-semibold text-heading"
          >
            다른 과목
          </h2>
          <Card as="div" className="overflow-hidden">
            <ul className="divide-y divide-line">
              {others.map((journey) => (
                <CourseRow key={journey.course.id} journey={journey} />
              ))}
            </ul>
          </Card>
        </section>
      )}

      {active.length > 0 && finished.length > 0 && (
        <Disclosure label={`사후 평가까지 마친 과목 ${finished.length}개`}>
          <Card as="div" className="overflow-hidden">
            <ul className="divide-y divide-line">
              {finished.map((journey) => (
                <CourseRow key={journey.course.id} journey={journey} />
              ))}
            </ul>
          </Card>
        </Disclosure>
      )}

      <nav
        aria-label="더하기"
        className="flex flex-wrap gap-x-4 gap-y-2 text-ink-soft"
      >
        <Link
          to="/courses"
          className="underline underline-offset-4 hover:text-heading"
        >
          과목 더하기
        </Link>
        <Link
          to="/analysis/import"
          className="underline underline-offset-4 hover:text-heading"
        >
          대화 가져오기
        </Link>
        <Link
          to="/materials/upload"
          className="underline underline-offset-4 hover:text-heading"
        >
          자료 올리기
        </Link>
      </nav>
    </div>
  );
}

// ---------- 과목이 없을 때 ----------

function FirstCourse({ courses }: { courses: Course[] }) {
  const { data: me } = useMe();
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold tracking-tight text-heading">
          {me ? `반가워요, ${me.name}님` : '반가워요'}
        </h1>
        <p className="text-ink-soft">과목마다 네 단계로 공부해요.</p>
      </div>
      <JourneyStepper current={1} />
      <Card
        as="section"
        aria-label="첫 과목 만들기"
        className="flex flex-col gap-4 p-6"
      >
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-semibold text-heading">
            듣는 과목을 만들어요
          </h2>
          <p className="text-ink-soft">
            과목 이름과 수업에 자주 나오는 낱말 몇 개면 돼요. 시험 날짜를 넣으면
            가까운 과목부터 챙겨 드려요.
          </p>
        </div>
        <CourseForm
          courses={courses}
          editing={null}
          onDone={() => {}}
          showTitle={false}
        />
      </Card>
    </div>
  );
}

function HomeContent() {
  const { data: courses } = useCourses();
  return courses.length === 0 ? (
    <FirstCourse courses={courses} />
  ) : (
    <Journeys courses={courses} />
  );
}

function HomePage() {
  return (
    <div className="mx-auto max-w-page px-6 pt-10 pb-20">
      <div className="mx-auto w-full max-w-4xl">
        <AsyncBoundary>
          <HomeContent />
        </AsyncBoundary>
      </div>
    </div>
  );
}

export default HomePage;
