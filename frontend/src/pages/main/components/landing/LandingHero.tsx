import { Link } from 'react-router-dom';
import { DemoStartButton } from '@/components';

// 1. 첫 화면: 흩어진 종이 위로 한 장이 들린 그림 + 헤드라인 + 진입 경로.
// 주 기능이 대화 분석이라 AI 대화 가져오기를 자료 올리기보다 앞에 둔다.
// 그림은 꾸밈이라 대체 글이 없고, 화면 모드에 맞는 한 장만 CSS 배경으로 불러온다
function LandingHero() {
  return (
    <div className="hero">
      <div className="hv" aria-hidden="true" />
      <h1>
        <span>공부는</span>
        <br />
        모르는 것부터.
      </h1>
      <div className="hbot">
        <div>
          <p className="lede sub">
            AI와 나눈 대화에서 헷갈린 개념을 찾아, 무엇부터 공부할지 순서를 짜
            드려요.
          </p>
          <div className="cta">
            <DemoStartButton className="pill">
              로그인 없이 체험하기
            </DemoStartButton>
            <Link to="/analysis/import" className="pill o">
              AI 대화 가져오기
            </Link>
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
  );
}

export default LandingHero;
