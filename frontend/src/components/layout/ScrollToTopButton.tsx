import { useEffect, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { ArrowUp } from 'lucide-react';
import { FADE_UP } from '@/constants/motion';
import { MAIN_CONTENT_ID } from './mainContent';

// 화면 한 장보다 더 내려가면 나타난다
const visibleFrom = () => window.innerHeight;

// "동작 줄이기"를 켠 기기에서는 부드럽게 스크롤하지 않는다
const scrollBehavior = (): ScrollBehavior =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ? 'auto'
    : 'smooth';

// 긴 화면에서 맨 위로 돌아가는 단추. 모든 화면 오른쪽 아래 끝에 둔다
// (테스트 기간의 의견 단추는 이 자리 위에 떠 있다, FeedbackButton).
// 누르면 키보드 포커스도 본문 맨 위로 옮겨, 다음 Tab이 화면 아래쪽에서 이어지지 않게 한다
function ScrollToTopButton() {
  // 뒤로 가기로 아래쪽 위치에서 열려도 바로 보이게 지금 위치로 시작한다
  const [visible, setVisible] = useState(() => window.scrollY > visibleFrom());

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      setVisible(window.scrollY > visibleFrom());
    };
    const handleScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    // 화면 이동 뒤 위치를 되돌리는 스크롤(ScrollRestoration)도 scroll 이벤트로 따라간다
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll);
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  const goTop = () => {
    document.getElementById(MAIN_CONTENT_ID)?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: scrollBehavior() });
  };

  return (
    <AnimatePresence initial={false}>
      {visible && (
        <m.button
          {...FADE_UP}
          type="button"
          onClick={goTop}
          aria-label="맨 위로 가기"
          title="맨 위로 가기"
          className="fixed right-4 bottom-4 z-30 flex size-11 items-center justify-center rounded-full border border-line-strong bg-surface-raised text-heading shadow-lg shadow-shade/15 transition-colors hover:bg-surface-muted lg:right-6 lg:bottom-6 print:hidden"
        >
          <ArrowUp size={20} aria-hidden="true" />
        </m.button>
      )}
    </AnimatePresence>
  );
}

export default ScrollToTopButton;
