import ExampleNote from './ExampleNote';

type Tone = 'weak' | 'strong' | 'none';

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
    note: '10월 2일 대화에서 대동법이 바꾼 세금을 다시 물었고, 10월 22일 퀴즈 3문제 중 1문제를 맞혔어요.',
  },
  {
    name: '균역법',
    stage: '보완 필요',
    tone: 'weak',
    note: '"특산물 대신 쌀로 내는 제도"라고 설명했다가 다시 물었고, 퀴즈 2문제를 모두 틀렸어요.',
  },
  {
    name: '삼정의 문란',
    stage: '근거 부족',
    tone: 'none',
    note: '대화 1개뿐이라 아직 판단하지 않았어요. 퀴즈를 풀면 알 수 있어요.',
  },
  {
    name: '공납과 방납',
    stage: '강점',
    tone: 'strong',
    note: '대화에서 스스로 설명했고, 퀴즈 2문제를 모두 맞혔어요.',
  },
];

const SEG_CLASS: Record<Tone, string> = {
  weak: 'seg lo',
  strong: 'seg',
  none: 'seg n',
};
const SEG_FILLED: Record<Tone, number> = { weak: 1, strong: 3, none: 0 };

// 5. "순서마다 이유를 보여 드려요." 단계 막대(3칸) 개념 넷을 두 줄로
function ReasonLevels() {
  return (
    <section className="sec">
      <div className="card know">
        <div className="top">
          <h2 className="h2">
            <span>순서마다</span>이유를 보여 드려요.
          </h2>
          <p>
            단계는 AI가 정하지 않아요. 대화와 퀴즈 기록을 정해진 규칙으로
            계산하고, AI는 그 이유를 설명만 해요. 근거가 적으면 &quot;근거
            부족&quot;이라고 말해요.
          </p>
        </div>
        <div className="kg">
          <ul className="cl">
            {CONCEPTS.map((concept) => (
              <li key={concept.name}>
                <div className="row">
                  <b>{concept.name}</b>
                  <span className="st">{concept.stage}</span>
                </div>
                <div className={SEG_CLASS[concept.tone]} aria-hidden="true">
                  {[0, 1, 2].map((index) => (
                    <i
                      key={index}
                      className={
                        index < SEG_FILLED[concept.tone] ? 'f' : undefined
                      }
                    />
                  ))}
                </div>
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
