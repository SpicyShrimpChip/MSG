// 예시 카드 아래 표시. 카드는 실제 화면이 아니라 예시라서 어느 화면의 예시인지 함께 적는다
function ExampleNote({ screen }: { screen: string }) {
  return <p className="ex">예시 화면이에요 · {screen}</p>;
}

export default ExampleNote;
