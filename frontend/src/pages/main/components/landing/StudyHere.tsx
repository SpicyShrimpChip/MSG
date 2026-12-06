import ExampleNote from './ExampleNote';

// 9. "찾은 자리에서 바로 공부해요." 요약(출처 인용 포함)·퀴즈·챗봇 카드 예시
function StudyHere() {
  return (
    <section className="sec">
      <div className="row" style={{ alignItems: 'end', flexWrap: 'wrap' }}>
        <h2 className="h2">
          <span>찾은 자리에서</span>바로 공부해요.
        </h2>
        <p className="sub" style={{ margin: 0, maxWidth: '24em' }}>
          짚어 준 개념을 바로 읽고, 풀고, 물어볼 수 있어요.
        </p>
      </div>
      <div className="bento">
        <div className="card big">
          <p className="lead">
            <b>요약.</b> 올린 자료에서 그 개념 부분만 뽑아요. 문장마다 자료의
            어디에서 왔는지 표시해요.
          </p>
          <div className="sum">
            <h4>대동법과 균역법은 무엇을 바꿨나</h4>
            <p>
              대동법은 집집마다 특산물로 내던 공납을 쌀·베·동전으로 내게 했어요.
              <sup>1</sup>
            </p>
            <p>
              땅 넓이를 기준으로 걷어서 땅이 많은 사람이 더 냈어요.<sup>1</sup>
            </p>
            <p>
              균역법은 군포를 2필에서 1필로 줄였어요.<sup>2</sup>
            </p>
            <p>
              줄어든 군포 수입은 결작 같은 다른 세금으로 메웠어요.<sup>2</sup>
            </p>
          </div>
          <p className="src">1 내 필기 3쪽 · 2 내 필기 5쪽</p>
          <div className="cite">
            <small>1 · 내 필기 3쪽에서</small>
            <p>대동법 — 공납(특산물)을 쌀·베·동전으로. 땅 넓이 기준으로 걷음</p>
          </div>
          <div className="cite two2">
            <small>2 · 내 필기 5쪽에서</small>
            <p>
              균역법 — <mark>군포 2필 → 1필.</mark> 모자란 건 결작, 어염세,
              선무군관포로 채움
            </p>
          </div>
        </div>
        <div className="card">
          <p className="lead">
            <b>퀴즈.</b> 헷갈린 지점을 그대로 물어요.
          </p>
          <p style={{ margin: '0 0 12px' }}>
            군포를 2필에서 1필로 줄인 제도는?
          </p>
          <div className="qz">
            <span>대동법</span>
            <span className="sel">균역법</span>
            <span>영정법</span>
          </div>
        </div>
        <div className="card">
          <p className="lead">
            <b>챗봇.</b> 내 자료와 기록을 아는 채로 답해요.
          </p>
          <div className="ch">
            <span className="me">그럼 대동법은 땅이 많으면 더 냈어?</span>
            <span className="ai">
              네. 땅 넓이에 따라 쌀을 걷어서 땅이 많은 사람이 더 냈어요.
            </span>
          </div>
        </div>
      </div>
      <ExampleNote screen="요약, 퀴즈, 챗봇" />
    </section>
  );
}

export default StudyHere;
