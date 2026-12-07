import { ArrowRight, Monitor, Server } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EXAMPLE_MASKS } from './privacyExample';

// 가린 한 곳: 원래 글자 위에 가린 표시가 덮인다. 화면 낭독기는 가린 표시만 읽는다
function Masked({ original, label }: { original: string; label: string }) {
  return (
    <span className="msk">
      <span className="msk-o" aria-hidden="true">
        {original}
      </span>
      <span className="msk-l">{label}</span>
    </span>
  );
}

// 8. "대화 파일은 내 컴퓨터에만 있어요." 고르기와 가리기를 같은 대화 카드 위에서 보여 준다:
// 왼쪽(내 브라우저)은 카드 두 장, 오른쪽(서버)은 공부한 대화 한 장만 이름이 가려진 채 도착한다.
// 넓은 화면에서는 스크롤을 따라 체크 → 잡담 흐려짐 → 이름 가림 → 서버 도착 순서로 진행되고,
// 좁은 화면·동작 줄이기에서는 다 끝난 모습 그대로다. 예시 이름은 누가 봐도 가짜인 값만 쓴다
const QUESTION = '인데요, 대동법이 뭐예요?';

function PrivacyFlow() {
  return (
    <section className="sec" data-area="privacy">
      <div className="head">
        <h2 className="h2">
          <span>대화 파일은</span>내 컴퓨터에만 있어요.
        </h2>
      </div>
      <div className="zones imp-zones">
        <div className="zone">
          <p className="zl">
            <Monitor size={16} aria-hidden="true" />내 브라우저
          </p>
          <ul className="imp-list" aria-label="내 브라우저의 대화">
            <li className="imp-card">
              <p className="imp-head">
                <span className="imp-check" aria-hidden="true" />
                <span className="sr-only">보냄:</span>
                한국사 조선 후기 복습
              </p>
              <p className="imp-line">
                저 <Masked original="홍길동" label={EXAMPLE_MASKS.name} />
                {QUESTION}
              </p>
            </li>
            <li className="imp-card imp-off">
              <p className="imp-head">
                <span className="imp-check off" aria-hidden="true" />
                <span className="sr-only">안 보냄:</span>
                주말 여행 계획
                <small className="imp-no" aria-hidden="true">
                  안 보냄
                </small>
              </p>
              <p className="imp-line">토요일에 부산 갈까?</p>
            </li>
          </ul>
        </div>
        <p className="zarrow">
          <ArrowRight size={18} aria-hidden="true" />
          <span>
            공부한 대화만
            <br />
            이름은 가려서
          </span>
        </p>
        <div className="zone srv imp-srv">
          <p className="zl">
            <Server size={16} aria-hidden="true" />
            서버
          </p>
          <div
            className="imp-card imp-recv"
            role="group"
            aria-label="서버에 도착한 대화"
          >
            <p className="imp-head">한국사 조선 후기 복습</p>
            <p className="imp-line">
              저 <span className="msk-l">{EXAMPLE_MASKS.name}</span>
              {QUESTION}
            </p>
          </div>
        </div>
      </div>
      <p className="zfoot">
        <Link to="/privacy" className="zlink">
          개인정보 처리방침
        </Link>
      </p>
    </section>
  );
}

export default PrivacyFlow;
