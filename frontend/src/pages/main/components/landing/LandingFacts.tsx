// 2. 사실 세 줄. 선만 두고 패널에 올리지 않는다(첫 화면 아래 둥근 카드 세 칸이 되면 흔한 랜딩 틀이 된다)
function LandingFacts() {
  return (
    <ul className="facts">
      <li>
        <b>세 AI가 따로 판단</b>
        <span>GPT·Claude·Gemini의 의견을 개념마다 나란히 보여 줘요.</span>
      </li>
      <li>
        <b>점수 대신 근거</b>
        <span>어느 대화의 어느 문장 때문인지 함께 보여 줘요.</span>
      </li>
      <li>
        <b>원본은 내 컴퓨터에만</b>
        <span>대화 파일은 브라우저에서 읽고, 고른 대화만 보내요.</span>
      </li>
    </ul>
  );
}

export default LandingFacts;
