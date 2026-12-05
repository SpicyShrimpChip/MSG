import ExampleNote from './ExampleNote';

// 10. "공부한 뒤에는 다시 확인해요." 공부 전·뒤 단계 표 (숫자 없이 단계만)
function ReCheck() {
  return (
    <section className="sec">
      <div className="two ctr">
        <div>
          <h2 className="h2">
            <span>공부한 뒤에는</span>다시 확인해요.
          </h2>
          <p className="sub">
            공부하기 전과 같은 개념, 같은 난이도로 한 번 더 풀어요. 올랐으면
            다음 개념으로, 아니면 복습 퀴즈로 이어져요.
          </p>
        </div>
        <div>
          <div className="card chk">
            <div className="hd">
              <span>개념</span>
              <span>공부 전</span>
              <span>공부 뒤</span>
            </div>
            <div className="ln">
              <div>
                <b>대동법</b>
                <small>한 단계 올랐어요</small>
              </div>
              <div>
                <div className="seg lo" aria-hidden="true">
                  <i className="f" />
                  <i />
                  <i />
                </div>
                <span>보완 필요</span>
              </div>
              <div>
                <div className="seg" aria-hidden="true">
                  <i className="f" />
                  <i className="f" />
                  <i />
                </div>
                <span>보통</span>
              </div>
            </div>
            <div className="ln">
              <div>
                <b>균역법</b>
                <small>아직 부족해요 · 복습 퀴즈로 이어서</small>
              </div>
              <div>
                <div className="seg lo" aria-hidden="true">
                  <i className="f" />
                  <i />
                  <i />
                </div>
                <span>보완 필요</span>
              </div>
              <div>
                <div className="seg lo" aria-hidden="true">
                  <i className="f" />
                  <i />
                  <i />
                </div>
                <span>보완 필요</span>
              </div>
            </div>
          </div>
          <ExampleNote screen="사전·사후평가" />
        </div>
      </div>
    </section>
  );
}

export default ReCheck;
