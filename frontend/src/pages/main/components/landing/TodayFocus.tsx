import { ListOrdered } from 'lucide-react';
import { StageTag } from './StageTag';
import ExampleNote from './ExampleNote';
import StepLabel from './StepLabel';

// 2. "오늘은 이것부터 해요." 개념 카드 예시 (근거 인용, 세 모델 의견). 예시 카드라 누를 수 있어 보이는 버튼 모양은 두지 않는다
function TodayFocus() {
  return (
    <section className="sec" data-area="today">
      <div className="two ctr">
        <div>
          <StepLabel step={1} />
          <h2 className="h2">
            <span>오늘은</span>이것부터 해요.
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
