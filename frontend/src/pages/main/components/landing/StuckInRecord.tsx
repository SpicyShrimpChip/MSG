import ExampleNote from './ExampleNote';

// 3. "막힌 곳은 기록에 남아 있어요." 대화 기록을 흐리게 깔고 한 줄만 짚는다
function StuckInRecord() {
  return (
    <section className="sec">
      <div className="two">
        <div>
          <h2 className="h2">
            <span>막힌 곳은</span>기록에 남아 있어요.
          </h2>
          <p className="sub">
            이미 AI에게 물어본 기록에 내가 어디서 막혔는지가 남아 있어요. 그
            문장을 찾아서 짚어 드려요.
          </p>
          <ul className="pts">
            <li className="on">
              <span className="k">1</span>
              <div>
                <b>되물은 곳을 찾아요.</b> 같은 개념을 여러 번 물었거나 답을
                듣고도 다시 물은 자리예요.
              </div>
            </li>
            <li>
              <span className="k">2</span>
              <div>
                <b>순서를 짜요.</b> 먼저 알아야 다음이 풀리는 개념을 앞에 둬요.
              </div>
            </li>
            <li>
              <span className="k">3</span>
              <div>
                <b>퀴즈로 확인해요.</b> 대화만으로 단정하지 않고, 풀어 본 결과를
                더 무겁게 봐요.
              </div>
            </li>
          </ul>
        </div>
        <div>
          <div className="card talk">
            <div className="row">
              <span>가져온 대화 · 한국사 조선 후기 복습</span>
              <span>10월 2일</span>
            </div>
            <p>조선 후기에 세금 제도가 어떻게 바뀌었어?</p>
            <p>전세는 영정법, 공납은 대동법, 군역은 균역법으로 바뀌었어요.</p>
            <p className="hit">
              그럼 <u>대동법이 군포를 반으로 줄여 준 거야?</u>
            </p>
            <div className="pop">
              <small>짚은 곳</small>
              군포를 줄인 건 균역법이에요. 두 제도를 바꿔 말한 자리라
              &quot;대동법&quot;을 순서 맨 앞에 넣었어요.
              <em>
                <span className="dot" />세 AI 중 둘은 이해 부족, 하나는 부분
                이해
              </em>
            </div>
            <p>군포를 2필에서 1필로 줄인 건 균역법이에요.</p>
            <p>균역법이랑 뭐가 달라?</p>
          </div>
          <ExampleNote screen="대화 가져오기" />
        </div>
      </div>
    </section>
  );
}

export default StuckInRecord;
