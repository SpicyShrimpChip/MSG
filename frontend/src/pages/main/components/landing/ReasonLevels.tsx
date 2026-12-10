import { StageBar, StageTag, type Tone } from './StageTag';
import ExampleNote from './ExampleNote';
import StepLabel from './StepLabel';

interface ConceptExample {
  name: string;
  stage: string;
  tone: Tone;
  note: string;
}

// 숫자 점수 없이 단계 이름과 근거만 보여 준다. 단계 이름은 앱 숙련도와 같다
const CONCEPTS: ConceptExample[] = [
  {
    name: '대동법',
    stage: '보완 필요',
    tone: 'weak',
    note: '다시 물었고, 퀴즈 3문제 중 1문제를 맞혔어요.',
  },
  {
    name: '균역법',
    stage: '보완 필요',
    tone: 'weak',
    note: '설명했다가 다시 물었고, 퀴즈 2문제를 모두 틀렸어요.',
  },
  {
    name: '삼정의 문란',
    stage: '근거 부족',
    tone: 'none',
    note: '대화 1개뿐이라 아직 판단하지 않았어요.',
  },
  {
    name: '공납과 방납',
    stage: '강점',
    tone: 'strong',
    note: '스스로 설명했고, 퀴즈 2문제를 모두 맞혔어요.',
  },
];

// 5. "왜 이 개념이 먼저인지 알려 줘요." 단계 막대(3칸) 개념 넷을 두 줄로.
// 제목은 다른 구역처럼 카드 밖에 둔다(카드 안에 있으면 예시 화면의 일부로 읽힌다)
function ReasonLevels() {
  return (
    <section className="sec" data-area="reason">
      <div className="head">
        <StepLabel step={4} />
        <h2 className="h2">
          <span>왜 이 개념이</span>먼저인지 알려 줘요
        </h2>
        <p className="sub">퀴즈 결과와 대화 기록을 같이 보고 정해요.</p>
      </div>
      <div className="card know">
        <div>
          <ul className="cl">
            {CONCEPTS.map((concept) => (
              <li key={concept.name}>
                <div className="row">
                  <b>{concept.name}</b>
                  <StageTag tone={concept.tone}>{concept.stage}</StageTag>
                </div>
                <StageBar tone={concept.tone} />
                <small>{concept.note}</small>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <ExampleNote screen="학습 대시보드" />
    </section>
  );
}

export default ReasonLevels;
