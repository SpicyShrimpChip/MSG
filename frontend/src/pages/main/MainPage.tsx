import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Pause, Play } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import LandingEnd from './components/landing/LandingEnd';
import LandingHero from './components/landing/LandingHero';
import PrivacyFlow from './components/landing/PrivacyFlow';
import ReCheck from './components/landing/ReCheck';
import ReasonLevels from './components/landing/ReasonLevels';
import StuckInRecord from './components/landing/StuckInRecord';
import StudyHere from './components/landing/StudyHere';
import ThreeJudges from './components/landing/ThreeJudges';
import TodayFocus from './components/landing/TodayFocus';
import TwoWaysJourney from './components/landing/TwoWaysJourney';
import WithdrawnToast from './components/WithdrawnToast';
import { useAutoTour } from './useAutoTour';
import { useRevealOnScroll } from './useRevealOnScroll';
import { useScrollScrub } from './useScrollScrub';
import './landing.css';
import './landing-motion.css';

// 스크롤 연동은 넓은 화면에서만 쓴다(휴대폰은 구역이 화면보다 높아 움직임이 다 끝나기 전에 지나간다)
const WIDE_QUERY = '(min-width: 1024px)';
function subscribeWide(onChange: () => void) {
  const query = window.matchMedia(WIDE_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}
function useWide() {
  return useSyncExternalStore(
    subscribeWide,
    () => window.matchMedia(WIDE_QUERY).matches,
    () => false,
  );
}

// 랜딩 구역을 위아래로 쌓는다. 색은 landing.css의 .landing 안에서만 정의한다.
// 첫 화면 다음 네 구역(오늘은 이것부터 → 막힌 곳 → 세 AI → 단계와 이유: 결론을 먼저, 이유를 차례로)은
// 한 과정이라 제목 위에 단계 표시(1 / 4)를 붙인다.
// 움직임(landing-motion.css): 넓은 화면에서는 모든 구역이 스크롤한 만큼 들어오고 나가며(휠을 가로채지 않는다),
// 좁은 화면에서는 구역이 화면에 들어오면 한 번 재생한다. "동작 줄이기"면 모두 끄고 지금 모습 그대로 둔다.
// 공지사항은 메인에 두지 않는다. 로그인 사용자용 홈(이어서 공부하기 등)은 나중에 따로 만든다
function MainPage() {
  const rootRef = useRef<HTMLDivElement>(null);
  const motionOn = !useReducedMotion();
  const wide = useWide();
  const scrollLinked = motionOn && wide;
  useRevealOnScroll(rootRef, motionOn);
  useScrollScrub(rootRef, scrollLinked);
  const tour = useAutoTour(rootRef, scrollLinked);
  const stopRef = useRef<HTMLButtonElement>(null);
  const resumeRef = useRef<HTMLButtonElement>(null);
  // 마지막 구역까지 내려오면 이어서 볼 구역이 없으니 이어서 보기 버튼을 거두고(푸터 링크도 가리지 않게)
  // 마지막 구역의 "처음부터 다시 둘러보기"에 맡긴다
  const [atEnd, setAtEnd] = useState(false);
  useEffect(() => {
    const end = rootRef.current?.querySelector('[data-area="end"]');
    if (!tour.paused || !end) return;
    // 마지막 구역 위끝이 화면 가운데를 넘었을 때부터(바로 앞 구역을 보는 중에는 버튼을 남긴다)
    const observer = new IntersectionObserver(
      ([entry]) => setAtEnd(entry.isIntersecting),
      { rootMargin: '0px 0px -50% 0px' },
    );
    observer.observe(end);
    return () => observer.disconnect();
  }, [tour.paused]);
  // 둘러보기를 켜면 키보드 사용자가 바로 멈출 수 있게 멈추기 버튼으로 포커스를 옮긴다(아무 키나 눌러도 멈춘다)
  // 멈추면 멈추기 버튼이 사라지므로, 포커스가 갈 곳을 잃었으면 중간에 멈춘 때는 같은 자리의 이어서 둘러보기 버튼으로,
  // 끝까지 본 때는 첫 화면 시작 버튼으로 돌려준다(화면은 움직이지 않게)
  const wasPlaying = useRef(false);
  useEffect(() => {
    if (tour.playing) {
      wasPlaying.current = true;
      stopRef.current?.focus({ preventScroll: true });
      return;
    }
    if (!wasPlaying.current) return;
    wasPlaying.current = false;
    const active = document.activeElement;
    if (active && active !== document.body) return;
    const target = tour.paused
      ? resumeRef.current
      : rootRef.current?.querySelector<HTMLElement>('.tour-go');
    target?.focus({ preventScroll: true });
  }, [tour.playing, tour.paused]);

  return (
    <>
      <div
        ref={rootRef}
        className="landing"
        data-motion={motionOn || undefined}
      >
        <div className="w">
          <LandingHero onTour={scrollLinked ? () => tour.start() : undefined} />
          <TodayFocus />
          <StuckInRecord />
          <ThreeJudges />
          <ReasonLevels />
          <TwoWaysJourney />
          <PrivacyFlow />
          <StudyHere linked={scrollLinked} />
          <ReCheck />
        </div>
        <LandingEnd
          linked={scrollLinked}
          onTourRestart={scrollLinked ? tour.restart : undefined}
        />
        {/* 화면 낭독기에 둘러보기가 켜지고 꺼진 것을 알린다 */}
        <p className="sr-only" role="status">
          {tour.playing
            ? '자동으로 둘러보는 중이에요. 아무 키나 누르면 멈춰요.'
            : tour.paused && scrollLinked
              ? '둘러보기를 멈췄어요. 이어서 둘러보기를 누르면 여기서부터 이어서 봐요.'
              : ''}
        </p>
        {tour.playing && (
          <button
            ref={stopRef}
            type="button"
            className="tour-stop"
            onClick={tour.stop}
          >
            <Pause size={15} aria-hidden="true" />
            둘러보기 멈추기
          </button>
        )}
        {/* 중간에 멈추면 같은 자리에 이어서 보기 버튼을 남긴다. 한 번 시작했다 멈춘 사람에게만 보인다 */}
        {!tour.playing && tour.paused && !atEnd && scrollLinked && (
          <button
            ref={resumeRef}
            type="button"
            className="tour-stop"
            onClick={() => tour.start()}
          >
            <Play size={15} aria-hidden="true" />
            이어서 둘러보기
          </button>
        )}
      </div>
      <WithdrawnToast />
    </>
  );
}

export default MainPage;
