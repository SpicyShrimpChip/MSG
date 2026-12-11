import { StageBar, StageTag } from './StageTag';
import ExampleNote from './ExampleNote';

// 10. "공부한 뒤 얼마나 늘었는지 봐요." 공부 전·뒤 단계 표 (숫자 없이 단계만)
function ReCheck() {
  return (
    <section className="sec" data-area="recheck">
      <div className="two ctr">
        <div>
          <h2 className="h2">
            <span>공부한 뒤 얼마나</span>늘었는지 봐요
          </h2>
          <p className="sub">
            공부 전에 푼 것과 같은 난이도로 한 번 더 풀어요.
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
                <b>빛의 삼원색</b>
                <small>두 단계 올랐어요</small>
              </div>
              <div>
                <StageBar tone="weak" />
                <StageTag tone="weak">보완 필요</StageTag>
              </div>
              <div>
                <StageBar tone="strong" />
                <StageTag tone="strong">강점</StageTag>
              </div>
            </div>
            <div className="ln">
              <div>
                <b>색의 삼원색</b>
                <small>한 단계 올랐어요 · 복습 퀴즈로 이어서</small>
              </div>
              <div>
                <StageBar tone="weak" />
                <StageTag tone="weak">보완 필요</StageTag>
              </div>
              <div>
                <StageBar tone="mid" />
                <StageTag tone="mid">보통</StageTag>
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
