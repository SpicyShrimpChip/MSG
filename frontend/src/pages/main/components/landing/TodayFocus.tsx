import { ListOrdered } from 'lucide-react';
import { StageTag } from './StageTag';
import ExampleNote from './ExampleNote';
import StepLabel from './StepLabel';

// 2. "오늘은 이 개념부터 해요." 개념 카드 예시 (가져온 대화 출처, 세 모델 의견).
// 대화 속 질문 문장은 바로 다음 구역(StuckInRecord)에서 보여 주므로 여기서는 되풀이하지 않는다. 예시 카드라 누를 수 있어 보이는 버튼 모양은 두지 않는다
function TodayFocus() {
  return (
    <section className="sec" data-area="today">
      <div className="two ctr">
        <div>
          <StepLabel step={1} />
          <h2 className="h2">
            <span>오늘은</span>이 개념부터 해요
          </h2>
        </div>
        <div>
          <div className="card focus">
            <div className="row">
              <span className="chip">
                <span className="dot" />
                한국사
              </span>
            </div>
            <h3>대동법</h3>

            <div className="quote">
              <small>
                10월 2일 · 가져온 대화 &quot;한국사 조선 후기 복습&quot;
              </small>
            </div>
            <ul className="models">
              <li>
                <span className="who">GPT 판단</span>
                <StageTag tone="weak">이해 부족</StageTag>
              </li>
              <li>
                <span className="who">Claude 판단</span>
                <StageTag tone="weak">이해 부족</StageTag>
              </li>
              <li>
                <span className="who">Gemini 판단</span>
                <StageTag tone="mid">부분 이해</StageTag>
              </li>
            </ul>
            <p className="nx">
              <ListOrdered size={15} aria-hidden="true" />
              맞춤 커리큘럼 1순위
            </p>
          </div>
          <ExampleNote screen="맞춤 커리큘럼" />
        </div>
      </div>
    </section>
  );
}

export default TodayFocus;
