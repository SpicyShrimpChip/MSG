import { Link } from 'react-router-dom';

// 8. "대화 파일은 내 컴퓨터에만 있어요." 4단계 흐름. 대화 가져오기를 소개한 바로 다음에 걱정을 푼다.
// 구역 끝에 개인정보 처리방침 링크를 둔다
function PrivacyFlow() {
  return (
    <section className="sec">
      <div className="two end-al">
        <h2 className="h2">
          <span>대화 파일은</span>내 컴퓨터에만 있어요.
        </h2>
        <p className="sub">
          파일을 읽고, 거르고, 가리는 일은 모두 내 브라우저에서 해요. 서버에는
          내가 고른 대화만 가요.
        </p>
      </div>
      <ol className="flow">
        <li>
          <small>내 브라우저</small>
          <b>파일 읽기</b>
          <p>내보낸 파일을 내 컴퓨터에서 열어요.</p>
        </li>
        <li>
          <small>내 브라우저</small>
          <b>공부 대화만 거르기</b>
          <p>공부와 상관없는 대화는 빼요.</p>
        </li>
        <li>
          <small>내 브라우저</small>
          <b>개인정보 가리기</b>
          <p>이름·연락처 같은 정보를 가려요.</p>
        </li>
        <li>
          <small>서버로</small>
          <b>고른 대화만 보내기</b>
          <p>목록에서 내가 고른 것만 보내요.</p>
        </li>
      </ol>
      <p className="flow-link">
        <Link to="/privacy">개인정보 처리방침</Link>
      </p>
    </section>
  );
}

export default PrivacyFlow;
