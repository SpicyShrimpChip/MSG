import LandingEnd from './components/landing/LandingEnd';
import LandingFacts from './components/landing/LandingFacts';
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
import './landing.css';

// 랜딩 구역 11개를 위아래로 쌓는다. 구역마다 독립된 컴포넌트라서
// 나중에 장면 넘김을 씌울 때 이 목록의 감싸는 틀만 바꾸면 된다.
// 색은 landing.css의 .landing 안에서만 정의한다(앱 색은 그대로).
// 공지사항은 메인에 두지 않는다. 로그인 사용자용 홈(이어서 공부하기 등)은 나중에 따로 만든다
function MainPage() {
  return (
    <>
      <div className="landing">
        <div className="w">
          <LandingHero />
          <LandingFacts />
          <TodayFocus />
          <StuckInRecord />
          <ThreeJudges />
          <ReasonLevels />
          <TwoWaysJourney />
          <PrivacyFlow />
          <StudyHere />
          <ReCheck />
        </div>
        <LandingEnd />
      </div>
      <WithdrawnToast />
    </>
  );
}

export default MainPage;
