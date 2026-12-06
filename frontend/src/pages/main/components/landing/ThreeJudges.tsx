import ExampleNote from './ExampleNote';

// 4. "세 AI가 따로 읽고 판단해요." 핵심 차별점이라 독립 구역. 카드 없이 형광펜 문장을 크게 놓고
// GPT·Claude·Gemini 판단을 세 단으로 나란히 둔다. 화면 문구는 "블라인드"가 아니라 "따로 판단"이다
function ThreeJudges() {
  return (
    <section className="sec">
      <div className="two end-al">
        <h2 className="h2">
          <span>세 AI가</span>따로 읽고 판단해요.
        </h2>
        <p className="sub">
          같은 대화를 GPT·Claude·Gemini가 서로의 답을 보지 않고 같은 기준으로
          판단해요. 의견이 갈리면 갈린 그대로 보여 드려요.
        </p>
      </div>
      <div className="tri">
        <p className="tq">
          <small>10월 2일 대화에서 · 대동법</small>
          그럼 <mark>대동법이 군포를 반으로 줄여 준 거야?</mark>
        </p>
        <ul className="tc">
          <li>
            <small>GPT</small>
            <b>
              <span className="dot" />
              이해 부족
            </b>
            <p>대동법과 균역법이 줄인 세금을 바꿔 말했어요.</p>
          </li>
          <li>
            <small>Claude</small>
            <b>
              <span className="dot" />
              이해 부족
            </b>
            <p>설명을 들은 뒤에도 두 제도의 차이를 다시 물었어요.</p>
          </li>
          <li>
            <small>Gemini</small>
            <b>
              <span className="dot g" />
              부분 이해
            </b>
            <p>공납을 쌀로 낸다는 점은 알고 있었어요.</p>
          </li>
        </ul>
        <p className="tn">
          단계는 이 의견을 그대로 쓰지 않고, 대화와 퀴즈 기록을 정해진 규칙으로
          계산해서 매겨요.
        </p>
      </div>
      <ExampleNote screen="학습 대시보드" />
    </section>
  );
}

export default ThreeJudges;
