import { useEffect, useRef } from 'react';
import { RotateCcw } from 'lucide-react';
import { Link } from 'react-router-dom';
// 첫 화면에 실리는 파일이라 묶음(index.ts) 대신 파일을 직접 가져온다 (묶음을 거치면 다른 화면 코드까지 첫 화면에 실린다)
import DemoStartButton from '@/components/common/DemoStartButton';

// 11. 마지막 구역: 같은 종이가 가지런한 한 더미로 쌓여 있다(첫 화면의 흩어짐 → 정리).
// 더미는 화면 아래로 잘려 나가게 놓고, 화면 모드에 맞는 그림 한 장만 CSS 배경으로 불러온다.
// linked(넓은 화면, 동작 줄이기 꺼짐): 구역을 조금 길게 하고 한 화면을 붙여 둔 채, 처음엔 더미 그림만 보이고
// 내릴수록 그림이 커지며 흐려지고(물러나고) 그 위 화면 가운데에 질문과 버튼이 차례로 떠오른다(--end-p, 0~1).
// 흐림은 미리 흐리게 그린 같은 그림(.ev::after)의 투명도만 바꾸고, 크기·위치는 transform만 바꿔
// 스크롤 중 다시 그리는 일이 없게 한다. 글은 투명할 때도 DOM에 있어 화면 낭독기가 읽고, 키보드로 오면 바로 보인다
// onTourRestart: 자동 둘러보기를 쓸 수 있을 때만(넓은 화면, 동작 줄이기 꺼짐) 처음부터 다시 보는 버튼을 둔다
function LandingEnd({
  linked,
  onTourRestart,
}: {
  linked: boolean;
  onTourRestart?: () => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!linked || !root) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = root.getBoundingClientRect();
      const scrollable = rect.height - window.innerHeight;
      const progress = Math.min(1, Math.max(0, -rect.top / scrollable));
      root.style.setProperty('--end-p', progress.toFixed(4));
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      root.style.removeProperty('--end-p');
    };
  }, [linked]);

  return (
    <div
      ref={rootRef}
      className="end"
      data-area="end"
      data-linked={linked || undefined}
    >
      <div className="end-pin">
        <div className="w">
          <h2 className="h2">오늘 뭐부터 하지?</h2>
          <p>가입 없이 예시 기록으로 먼저 둘러볼 수 있어요.</p>
          <DemoStartButton className="pill">
            로그인 없이 체험하기
          </DemoStartButton>
          {/* 바로 쓰려는 사람은 두 시작 경로로(로그인이 필요하면 로그인·가입을 거쳐 돌아온다) */}
          <div className="start end-alt">
            바로 시작하려면 <Link to="/analysis/import">AI 대화 가져오기</Link>{' '}
            또는 <Link to="/materials/upload">자료 올리고 시작하기</Link>
          </div>
          {onTourRestart && (
            <button
              type="button"
              className="tour-go end-tour"
              onClick={onTourRestart}
            >
              <RotateCcw size={14} aria-hidden="true" />
              처음부터 다시 둘러보기
            </button>
          )}
        </div>
        <div className="ev" aria-hidden="true" />
      </div>
    </div>
  );
}

export default LandingEnd;
