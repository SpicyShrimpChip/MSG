import ExampleNote from './ExampleNote';

// 2. "오늘은 이것부터 해요." 개념 카드 예시 (근거 인용, 세 모델 의견). 카드 안 버튼 모양은 누를 수 없다
function TodayFocus() {
  return (
    <section className="sec">
      <div className="two ctr">
        <div>
          <h2 className="h2">
            <span>오늘은</span>이것부터 해요.
          </h2>
          <p className="sub">
            들어오면 가장 먼저 할 것 하나를 보여 드려요. 왜 그것인지, 어느
            대화의 어느 문장 때문인지도 같이 있어요.
          </p>
        </div>
        <div>
          <div className="card focus">
            <div className="row">
              <span className="chip">
                <span className="dot" />
                한국사 · 오늘은 이것부터
              </span>
            </div>
            <h3>대동법</h3>
            <p className="why">
              대동법이 바꾼 세금을 균역법과 바꿔서 알고 있었어요. 확인 퀴즈도
              3문제 중 1문제만 맞혔어요.
            </p>
            <div className="quote">
              <q>
                그럼 <mark>대동법이 군포를 반으로 줄여 준 거야?</mark>{' '}
                균역법이랑 뭐가 달라?
              </q>
              <small>
                10월 2일 · 가져온 대화 &quot;한국사 조선 후기 복습&quot;
              </small>
            </div>
            <ul className="models">
              <li>
                <span className="dot" />
                GPT 이해 부족
              </li>
              <li>
                <span className="dot" />
                Claude 이해 부족
              </li>
              <li>
                <span className="dot" />
                Gemini 부분 이해
              </li>
            </ul>
            <div className="foot">
              <p>
                핵심 개념을 읽고 <b>확인 퀴즈</b>로 이어져요.
              </p>
              <span className="pill sm">이것부터 시작</span>
            </div>
          </div>
          <ExampleNote screen="맞춤 커리큘럼" />
        </div>
      </div>
    </section>
  );
}

export default TodayFocus;
