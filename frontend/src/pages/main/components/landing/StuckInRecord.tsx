import ExampleNote from './ExampleNote';
import StepLabel from './StepLabel';

interface Message {
  role: 'me' | 'ai';
  text: string;
}

const BEFORE: Message[] = [
  { role: 'me', text: '조선 후기에 세금 제도가 어떻게 바뀌었어?' },
  {
    role: 'ai',
    text: '전세는 영정법, 공납은 대동법, 군역은 균역법으로 바뀌었어요.',
  },
];
const AFTER: Message[] = [
  { role: 'ai', text: '군포를 2필에서 1필로 줄인 건 균역법이에요.' },
  { role: 'me', text: '균역법이랑 뭐가 달라?' },
];

// 말풍선 하나. 앱의 대화 가져오기 화면(ConversationView)과 같은 모양: 내 말은 오른쪽 먹색,
// AI 답은 왼쪽 테두리 회색에 서비스 이름. 가져온 대화는 사용자의 기록이라 AI 말풍선도 보라색으로 칠하지 않는다
function Bubble({ message }: { message: Message }) {
  return (
    <li className={message.role}>
      <span className="sr-only">{message.role === 'me' ? '나' : 'AI'}</span>
      {message.role === 'ai' && <small aria-hidden="true">AI</small>}
      <p>{message.text}</p>
    </li>
  );
}

// 3. "대화에서 헷갈린 질문을 찾아요." 가져온 대화를 채팅 모양으로 흐리게 깔고, 막힌 한 마디만 선명하게 짚는다
function StuckInRecord() {
  return (
    <section className="sec" data-area="stuck">
      <div className="two ctr">
        <div>
          <StepLabel step={2} />
          <h2 className="h2">
            <span>대화에서 헷갈린</span>질문을 찾아요
          </h2>
        </div>
        <div>
          <div className="card talk">
            <div className="row">
              <span>가져온 대화 · 한국사 조선 후기 복습</span>
              <span>10월 2일</span>
            </div>
            <ol className="msgs" aria-label="대화 내용">
              {BEFORE.map((message) => (
                <Bubble key={message.text} message={message} />
              ))}
              <li className="me hit">
                <span className="sr-only">나</span>
                <p>
                  그럼 <u>대동법이 군포를 반으로 줄여 준 거야?</u>
                </p>
                <div className="pop">
                  <small>헷갈린 곳</small>
                  군포를 줄인 건 균역법이에요. 두 제도를 바꿔 말했어요.
                </div>
              </li>
              {AFTER.map((message) => (
                <Bubble key={message.text} message={message} />
              ))}
            </ol>
          </div>
          <ExampleNote screen="대화 가져오기" />
        </div>
      </div>
    </section>
  );
}

export default StuckInRecord;
