import { SHOW_CHATBOT } from './landingFeatures';

// 7. "두 가지로 시작해서 한 길로 공부해요." 시작 카드 둘이 한 선으로 합쳐져 네 단계로 이어진다.
// 멘토링에서 나온 "첫 화면에 여정을 한 번에" 처방. 카드는 설명이라 누르는 곳이 아니다(진입은 첫 화면 버튼)
function TwoWaysJourney() {
  return (
    <section className="sec" data-area="ways">
      <div className="head">
        <h2 className="h2">
          <span>두 가지로 시작해서</span>한 길로 공부해요.
        </h2>
      </div>
      <div className="jr">
        <div className="jin">
          <div>
            <small>시작 · 대화 기록이 있다면</small>
            <b>AI 대화 가져오기</b>
            <p>내보낸 대화 파일에서 헷갈린 곳을 찾아요.</p>
          </div>
          <div>
            <small>시작 · 기록이 없어도</small>
            <b>자료 올리기</b>
            <p>필기나 정리 노트에서 개념을 뽑아요.</p>
          </div>
        </div>
        <svg
          className="jc"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M0 24 C55 24 45 50 100 50" />
          <path d="M0 76 C55 76 45 50 100 50" />
        </svg>
        <ul className="jout">
          <li>
            <small>진단</small>
            <b>학습 대시보드</b>
          </li>
          <li>
            <small>순서</small>
            <b>맞춤 커리큘럼</b>
          </li>
          <li>
            <small>공부</small>
            <b>{SHOW_CHATBOT ? '요약·퀴즈·챗봇' : '요약·퀴즈'}</b>
          </li>
          <li>
            <small>확인</small>
            <b>사전·사후평가</b>
          </li>
        </ul>
      </div>
    </section>
  );
}

export default TwoWaysJourney;
