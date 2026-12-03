import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { ArrowDown, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  AnimatePresence,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from 'motion/react';
import * as m from 'motion/react-m';
import { FADE_UP, SWEEP_TRANSITION } from '@/constants';
import { StartPaths } from '@/components';
import { holdHeaderDuringScroll } from '@/components/layout/useHideOnScroll';
import { cn } from '@/utils';
import PrivacyNotice from '../PrivacyNotice';
import { SceneMotionContext } from './sceneMotionContext';
import { storyStepText } from './storyAnnouncement';
import { STORY_STEPS } from './storySteps';
import { useStoryStepScroll } from './useStoryStepScroll';

const TOTAL = STORY_STEPS.length;
// 다음 장면으로 넘어가기까지 스크롤할 양 (화면 높이 대비). 11/6: 76vh → 55vh로 줄임
const STEP_SCROLL_VH = 55;
// 이전·다음을 누른 뒤 이 시간 안에 다시 누르면 아직 도착 전으로 보고 그 목표에서 이어 간다
const PENDING_MS = 900;

// 다음 장면은 진행 방향 쪽에서 가림막을 걷듯 들어오고, 이전 장면은 반대쪽으로 밀려나며 흐려진다
const SCENE_VARIANTS = {
  enter: (direction: number) => ({
    clipPath: direction > 0 ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)',
    x: `${direction * 6}%`,
    zIndex: 1,
  }),
  center: { clipPath: 'inset(0 0 0 0%)', x: 0, zIndex: 1 },
  exit: (direction: number) => ({
    opacity: 0,
    x: `${direction * -6}%`,
    zIndex: 0,
  }),
};

// 장면을 담는 카드. 가짜 브라우저 틀(창 점·주소줄) 없이 어느 화면인지 이름표만 단다.
// 주인공은 장면이라 틀은 흰 카드 + 얇은 선 + 작은 그림자로 조용하게 둔다
function SceneCard({
  screen,
  hidden = false,
  className,
  children,
}: {
  screen: string;
  // 화면 낭독기에서 감출지(고정 무대는 단계 글을 따로 읽어 주므로 꾸밈 장면을 감춘다)
  hidden?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <figure
      aria-hidden={hidden || undefined}
      className={cn(
        'm-0 overflow-hidden rounded-2xl border border-line bg-surface-raised shadow-lg shadow-shade/6',
        className,
      )}
    >
      <figcaption className="px-6 pt-5 text-caption text-ink-muted max-lg:px-4 max-lg:pt-3">
        {screen}
      </figcaption>
      {children}
    </figure>
  );
}

// 폰의 고정 무대는 남은 높이가 기기마다 달라, 장면이 넘치면 비율을 지켜 줄여서 칸에 맞춘다
function FitToBox({ children }: { children: ReactNode }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const content = contentRef.current;
    if (!box || !content) return;
    const update = () => {
      const natural = content.offsetHeight;
      setScale(natural > 0 ? Math.min(1, box.clientHeight / natural) : 1);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(box);
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={boxRef} className="min-h-0 flex-1 overflow-hidden">
      <div
        ref={contentRef}
        style={{ transform: `scale(${scale})` }}
        className="origin-top"
      >
        {children}
      </div>
    </div>
  );
}

// 이전·다음 단추와 "n / 6", 소개 건너뛰기. 넓은 화면과 폰이 같은 모양을 쓴다
function StepControls({
  step,
  onStep,
  onSkip,
}: {
  step: number;
  onStep: (delta: number) => void;
  onSkip: () => void;
}) {
  const arrow =
    'grid size-10 place-items-center rounded-full border border-line bg-surface-raised text-heading transition-colors hover:border-line-strong disabled:opacity-40 disabled:hover:border-line';
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <button
          type="button"
          className={arrow}
          onClick={() => onStep(-1)}
          disabled={step === 0}
          aria-label="이전 단계"
        >
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <p className="min-w-12 text-center text-body font-semibold text-heading tabular-nums">
          {step + 1}
          <span className="font-normal text-ink-muted"> / {TOTAL}</span>
          <span className="sr-only">단계</span>
        </p>
        <button
          type="button"
          className={arrow}
          onClick={() => onStep(1)}
          disabled={step === TOTAL - 1}
          aria-label="다음 단계"
        >
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      </div>
      <button
        type="button"
        onClick={onSkip}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-caption text-ink-soft transition-colors hover:text-heading"
      >
        소개 건너뛰기
        <ArrowDown size={15} aria-hidden="true" />
      </button>
    </div>
  );
}

// 들어오는 장면과 나가는 장면을 같은 칸에 겹쳐 둔다
function SceneSlot({ step, direction }: { step: number; direction: number }) {
  const { Scene } = STORY_STEPS[step];
  return (
    <AnimatePresence initial={false} custom={direction}>
      <m.div
        key={step}
        custom={direction}
        variants={SCENE_VARIANTS}
        initial="enter"
        animate="center"
        exit="exit"
        transition={SWEEP_TRANSITION}
        className="[grid-area:1/1]"
      >
        <Scene />
      </m.div>
    </AnimatePresence>
  );
}

// 무대를 화면에 고정해 두고 스크롤 한 번에 한 단계씩 넘긴다(넓은 화면·폰 공통, 배치만 다르다)
function PinnedStory({ header }: { header: ReactNode }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ step: 0, direction: 1 });
  // 단계 이름·이전/다음을 눌렀을 때만 그 단계 문장을 읽는다(스크롤로 바뀔 때마다 읽으면 시끄럽다)
  const [announcement, setAnnouncement] = useState('');
  const { step, direction } = view;
  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ['start start', 'end end'],
  });

  useMotionValueEvent(scrollYProgress, 'change', (progress) => {
    const next = Math.min(TOTAL - 1, Math.max(0, Math.floor(progress * TOTAL)));
    setView((current) =>
      current.step === next
        ? current
        : { step: next, direction: next > current.step ? 1 : -1 },
    );
  });

  // 그 단계가 보이는 스크롤 위치로 옮긴다 (가운데쯤에 멈춰 앞뒤로 조금 움직여도 넘어가지 않게)
  const scrollToStep = useCallback((index: number) => {
    const track = trackRef.current;
    if (!track) return;
    const top = track.getBoundingClientRect().top + window.scrollY;
    const scrollable = track.offsetHeight - window.innerHeight;
    holdHeaderDuringScroll();
    window.scrollTo({
      top: top + (scrollable * (index + 0.5)) / TOTAL,
      behavior: 'smooth',
    });
  }, []);

  // 부드럽게 옮기는 중에는 화면의 단계가 아직 안 바뀌었으므로, 방금 누른 목표에서 한 칸 더 간다(빠르게 두 번 눌러도 두 칸)
  const pendingRef = useRef<number | null>(null);
  const pendingTimerRef = useRef(0);
  const goTo = (index: number) => {
    if (index < 0 || index >= TOTAL) return;
    pendingRef.current = index;
    window.clearTimeout(pendingTimerRef.current);
    pendingTimerRef.current = window.setTimeout(() => {
      pendingRef.current = null;
    }, PENDING_MS);
    setAnnouncement(storyStepText(STORY_STEPS[index], index, TOTAL));
    scrollToStep(index);
  };

  const goBy = (delta: number) => {
    goTo((pendingRef.current ?? step) + delta);
  };

  // 소개 다음 구역으로 옮기고 키보드 포커스도 그리로 보낸다
  const skip = () => {
    const end = endRef.current;
    if (!end) return;
    end.focus({ preventScroll: true });
    window.scrollTo({
      top: end.getBoundingClientRect().top + window.scrollY - 96,
      behavior: 'smooth',
    });
  };

  useStoryStepScroll({ trackRef, step, total: TOTAL, goTo: scrollToStep });

  const current = STORY_STEPS[step];

  return (
    <>
      <div
        ref={trackRef}
        className="relative"
        // 고정된 무대 한 화면 + 단계마다 STEP_SCROLL_VH만큼
        style={{ height: `calc(100svh + ${TOTAL * STEP_SCROLL_VH}vh)` }}
      >
        {/* 터치 스크롤이 단계 자리에 멈추게 하는 스냅 지점(useStoryStepScroll). 세게 밀어도 지점마다 멈춘다.
            html의 scroll-padding-top(상단바 높이)만큼 스냅이 위에서 멈추므로 그만큼 내려 둔다(scrollToStep 위치와 같게) */}
        {STORY_STEPS.map((item, index) => (
          <div
            key={item.title}
            aria-hidden="true"
            className="absolute inset-x-0 h-px snap-start snap-always"
            style={{
              top: `calc(${(index + 0.5) * STEP_SCROLL_VH}vh + var(--sticky-offset, 0px))`,
            }}
          />
        ))}
        {/* 넓은 화면은 머리말을 무대 안에 두어 장면과 항상 같이 움직인다. 머리말+장면을 한 묶음으로 남은 높이 가운데에 둬서 제목이 장면 바로 위에 온다.
            위 여백은 화면 위에 붙은 체험 띠+상단바 높이(--sticky-offset)이고, 상단바가 숨으면(Header가 <html data-header-hidden>) 남는 체험 띠 높이(--banner-offset)에
            아래와 같은 여백만 더해 장면이 아래로 쏠리지 않게 한다. 폰은 늘 --sticky-offset을 비워 둔다(상단바가 숨었다 나타나도 단계 이름을 가리지 않고 무대가 들썩이지 않게) */}
        <div className="sticky top-0 flex h-svh flex-col justify-center gap-6 pt-[calc(var(--sticky-offset,4rem)+0.75rem)] pb-6 motion-safe:transition-[padding-top] max-lg:justify-start max-lg:gap-4 max-lg:pb-4 lg:pt-(--sticky-offset,5rem) lg:in-data-[header-hidden]:pt-[calc(var(--banner-offset,0px)+1.5rem)] [@media(min-height:900px)]:gap-12">
          <div className="max-lg:hidden">{header}</div>
          {/* 화면 낭독기용 전체 단계. 눈에 보이는 무대는 지금 단계만 DOM에 있어 나머지를 읽지 못하므로 따로 둔다 */}
          <ol className="sr-only">
            {STORY_STEPS.map((item, index) => (
              <li key={item.title}>{storyStepText(item, index, TOTAL)}</li>
            ))}
          </ol>
          <p aria-live="polite" className="sr-only">
            {announcement}
          </p>
          <div className="grid min-h-0 grid-cols-[minmax(0,4fr)_minmax(0,7fr)] items-center gap-14 max-lg:flex max-lg:flex-1 max-lg:flex-col max-lg:items-stretch max-lg:gap-4">
            <div className="flex flex-col gap-8">
              {/* 단계 표시 + 제목 + 한두 줄 설명. 위 화면 낭독기용 목록과 겹쳐 읽히지 않게 감춘다 */}
              <div aria-hidden="true" className="min-h-52 max-lg:min-h-0">
                <AnimatePresence mode="wait" initial={false}>
                  <m.div
                    key={step}
                    {...FADE_UP}
                    className="flex flex-col gap-4 max-lg:gap-2"
                  >
                    <p className="text-caption text-ink-muted">
                      <span className="max-lg:hidden">
                        {step + 1}단계 · 전체 {TOTAL}단계
                      </span>
                      <span className="lg:hidden">{current.title}</span>
                    </p>
                    <h3 className="text-4xl leading-tight font-semibold tracking-tight whitespace-pre-line text-heading max-lg:text-2xl max-lg:leading-snug">
                      {current.headline}
                    </h3>
                    <p className="text-lg leading-relaxed text-ink-soft max-lg:min-h-[4.5em] max-lg:text-body">
                      {current.body}
                    </p>
                  </m.div>
                </AnimatePresence>
              </div>

              {/* 단계 이름 목록(넓은 화면): 번호 원으로 누를 수 있는 목록임을 보이고, 지금 단계는 채운 원, 지난 단계는 체크로 짚는다 */}
              <ol className="flex flex-col max-lg:hidden">
                {STORY_STEPS.map((item, index) => {
                  const active = index === step;
                  const done = index < step;
                  return (
                    <li key={item.title}>
                      <button
                        type="button"
                        onClick={() => goTo(index)}
                        aria-current={active ? 'step' : undefined}
                        className={cn(
                          'group flex min-h-10 w-full items-center gap-3 text-left transition-colors',
                          active
                            ? 'font-semibold text-heading'
                            : 'text-ink-muted hover:text-heading',
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            'grid size-7 shrink-0 place-items-center rounded-full text-caption font-semibold transition-colors',
                            active && 'bg-primary text-on-primary',
                            done && 'bg-primary-soft text-primary',
                            !active &&
                              !done &&
                              'border border-line-strong text-ink-muted group-hover:border-primary group-hover:text-primary',
                          )}
                        >
                          {done ? (
                            <Check size={14} strokeWidth={2.5} />
                          ) : (
                            index + 1
                          )}
                        </span>
                        {item.title}
                      </button>
                    </li>
                  );
                })}
              </ol>

              <div className="max-lg:hidden">
                <StepControls step={step} onStep={goBy} onSkip={skip} />
              </div>
            </div>

            <SceneCard
              screen={current.screen}
              hidden
              className="max-lg:flex max-lg:min-h-0 max-lg:flex-1 max-lg:flex-col"
            >
              {/* 넓은 화면은 높이를 고정해 장면마다 창이 들썩이지 않게 하고, 폰은 남은 높이를 다 쓰되 넘치면 줄여서 맞춘다 */}
              <div className="grid h-110 overflow-hidden px-6.5 pt-4 pb-6.5 max-lg:hidden">
                <SceneSlot step={step} direction={direction} />
              </div>
              <div className="flex min-h-0 flex-1 flex-col px-4 pt-2 pb-4 lg:hidden">
                <FitToBox>
                  <div className="grid overflow-hidden">
                    <SceneSlot step={step} direction={direction} />
                  </div>
                </FitToBox>
              </div>
            </SceneCard>

            <div className="lg:hidden">
              <StepControls step={step} onStep={goBy} onSkip={skip} />
            </div>
          </div>
        </div>
      </div>
      {/* 건너뛰기 뒤 키보드 포커스가 갈 자리(바로 다음 구역 앞) */}
      <div ref={endRef} tabIndex={-1} className="outline-hidden" />
    </>
  );
}

// "동작 줄이기": 고정 없이 단계를 차례로 쌓고, 장면은 마지막 모습으로 보여 준다
function StackedStory() {
  return (
    <SceneMotionContext value={false}>
      <ol className="flex flex-col gap-14">
        {STORY_STEPS.map((item, index) => (
          <li key={item.title} className="flex flex-col gap-5">
            <div className="flex flex-col gap-2.5">
              <p className="text-caption text-ink-muted">
                {index + 1}단계 · {item.title}
              </p>
              <h3 className="text-2xl leading-snug font-semibold tracking-tight whitespace-pre-line text-heading">
                {item.headline}
              </h3>
              <p className="leading-relaxed text-ink-soft">{item.body}</p>
            </div>
            <SceneCard screen={item.screen}>
              <div className="px-5 pt-3 pb-5">
                <item.Scene />
              </div>
            </SceneCard>
          </li>
        ))}
      </ol>
    </SceneMotionContext>
  );
}

// 소개 머리말. 넓은 화면 무대와 폰에 한 번씩 그리므로 id는 한쪽에만 붙인다
// (숨겨진 쪽의 제목이어도 section의 aria-labelledby 이름으로 읽힌다)
function intro(withId: boolean) {
  return (
    // 구간 이름표: 한 줄 제목 + 오른쪽 설명 + 본문 폭 끝까지 가는 선. 주인공은 아래 장면이라 작게 둔다
    <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1.5 border-b border-line pb-4">
      <h2
        id={withId ? 'story-title' : undefined}
        className="text-xl font-semibold tracking-tight text-heading"
      >
        대화 기록이 공부 순서가 되기까지
      </h2>
      <p className="text-body text-ink-soft">
        AI 대화 기록이 적어도 괜찮아요. 자료로 시작해도 퀴즈 기록이 쌓이면 같은
        방식으로 분석해요.
      </p>
    </div>
  );
}

// 메인 소개 6단계: 대화 가져오기 → 개인정보 가리기 → 강점·약점 → 판단 근거 → 맞춤 순서 → 나아졌는지 확인
function ScrollStory() {
  const reducedMotion = useReducedMotion();

  return (
    <section aria-labelledby="story-title">
      <div className="mx-auto flex max-w-page flex-col gap-10 px-6 pt-24 pb-22">
        {reducedMotion ? (
          <div className="flex flex-col gap-10">
            {intro(true)}
            <StackedStory />
          </div>
        ) : (
          <div className="flex flex-col gap-10 max-lg:gap-0">
            {/* 폰은 무대 높이를 아끼려고 머리말을 무대 밖 위에 둔다. 넓은 화면은 무대 안에 넣어 장면과 함께 고정한다 */}
            <div className="lg:hidden">{intro(false)}</div>
            <PinnedStory header={intro(true)} />
          </div>
        )}

        <StartPaths />
        <PrivacyNotice />
      </div>
    </section>
  );
}

export default ScrollStory;
