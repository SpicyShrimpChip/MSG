import { StageTag } from './StageTag';
import ExampleNote from './ExampleNote';
import StepLabel from './StepLabel';

// 4. "GPT·Claude·Gemini가 각자 판단해요." 핵심 차별점이라 독립 구역. 카드 없이 형광펜 문장을 크게 놓고
// GPT·Claude·Gemini 판단을 세 단으로 나란히 둔다. 화면 문구는 "블라인드"가 아니라 "따로 판단"이다
function ThreeJudges() {
  return (
    <section className="sec" data-area="three">
      <div className="head">
        <StepLabel step={3} />
        <h2 className="h2">
          <span>GPT·Claude·Gemini가</span>각자 판단해요
        </h2>
        <p className="sub">셋의 의견이 다르면 다른 대로 보여 줘요.</p>
      </div>
      <div className="tri">
        <p className="tq">
          <small>10월 2일 대화에서 · 빛의 삼원색</small>
          그럼 <mark>빨강 빛이랑 초록 빛을 섞으면 갈색이야?</mark>
        </p>
        <ul className="tc">
          <li>
            <small>GPT의 판단</small>{' '}
            <b>
              <StageTag tone="weak" size={22}>
                이해 부족
              </StageTag>
            </b>
            <p>빛 섞기를 물감 섞기처럼 말했어요.</p>
          </li>
          <li>
            <small>Claude의 판단</small>{' '}
            <b>
              <StageTag tone="weak" size={22}>
                이해 부족
              </StageTag>
            </b>
            <p>설명을 들은 뒤에도 물감과 뭐가 다른지 다시 물었어요.</p>
          </li>
          <li>
            <small>Gemini의 판단</small>{' '}
            <b>
              <StageTag tone="mid" size={22}>
                부분 이해
              </StageTag>
            </b>
            <p>빨강·초록·파랑이 화면의 기본 색이라는 건 알고 있었어요.</p>
          </li>
        </ul>
      </div>
      <ExampleNote screen="학습분석" />
    </section>
  );
}

export default ThreeJudges;
