// 첫 화면 다음 네 구역(오늘은 이것부터 → 막힌 곳 → 세 AI → 단계와 이유)이 한 과정이라는 걸 보이는 작은 단계 표시.
// 숫자와 짧은 막대 네 칸(지금까지 온 칸이 짙다). 화면 낭독기는 "4단계 중 1단계"로 읽는다
const TOTAL = 4;

function StepLabel({ step }: { step: number }) {
  return (
    <p className="stepno">
      <span className="sr-only">
        {TOTAL}단계 중 {step}단계
      </span>
      <span aria-hidden="true">
        <b>{step}</b> / {TOTAL}
      </span>
      <span className="stepbar" aria-hidden="true">
        {Array.from({ length: TOTAL }, (_, index) => (
          <i key={index} data-on={index < step || undefined} />
        ))}
      </span>
    </p>
  );
}

export default StepLabel;
