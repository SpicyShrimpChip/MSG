import { Play } from 'lucide-react';
import { Link } from 'react-router-dom';
// 첫 화면에 실리는 파일이라 묶음(index.ts) 대신 파일을 직접 가져온다 (묶음을 거치면 다른 화면 코드까지 첫 화면에 실린다)
import DemoStartButton from '@/components/common/DemoStartButton';

// 1. 첫 화면: 흩어진 종이 위로 한 장이 들린 그림 + 헤드라인 + 진입 경로.
// 넓은 화면에서는 첫 화면이 화면 높이를 채우고, 그림과 글을 한 묶음(.hstage)으로 세로 가운데에 둔다
// (글만 옮기면 그림과 따로 놀고, 높은 화면에서 다음 구역 제목이 첫 화면에 같이 보인다).
// 주 기능이 대화 분석이라 AI 대화 가져오기를 자료 올리기보다 앞에 둔다.
// 그림은 꾸밈이라 대체 글이 없고, 화면 모드에 맞는 한 장만 CSS 배경으로 불러온다.
// onTour: 자동 둘러보기를 쓸 수 있을 때만(넓은 화면, 동작 줄이기 꺼짐) 시작 버튼을 보인다
function LandingHero({ onTour }: { onTour?: () => void }) {
  return (
    <div className="hero" data-area="hero">
      <div className="hstage">
        <div className="hv" aria-hidden="true" />
        <h1>
          <span>공부는</span>
          <br />
          모르는 것부터.
        </h1>
        <div className="hbot">
          <div>
            <p className="lede sub">
              <span className="lede-a">
                AI랑 공부한 대화에서 헷갈린 개념을 찾아
              </span>{' '}
              퀴즈와 공부 순서로 만들어 줘요.
            </p>
            <div className="cta">
              <DemoStartButton className="pill">
                로그인 없이 체험하기
              </DemoStartButton>
              <Link to="/analysis/import" className="pill o">
                AI 대화 가져오기
              </Link>
              {onTour && (
                <button type="button" className="tour-go" onClick={onTour}>
                  <Play size={14} aria-hidden="true" />
                  자동으로 둘러보기
                </button>
              )}
            </div>
            <p className="start">
              대화 기록이 없다면{' '}
              <Link to="/materials/upload">자료 올리고 시작하기</Link>
            </p>
            <p className="lock">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="4" y="11" width="16" height="10" rx="2" />
                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
              </svg>
              원본 대화 파일은 서버로 보내지 않아요
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LandingHero;
