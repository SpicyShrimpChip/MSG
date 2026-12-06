import { DemoStartButton } from '@/components';

// 11. 마지막 구역: 같은 종이가 가지런한 한 더미로 쌓여 있다(첫 화면의 흩어짐 → 정리).
// 더미는 화면 아래로 잘려 나가게 놓고, 화면 모드에 맞는 그림 한 장만 CSS 배경으로 불러온다
function LandingEnd() {
  return (
    <div className="end">
      <div className="w">
        <h2 className="h2">오늘 뭐부터 하지?</h2>
        <p>가입 없이 예시 기록으로 먼저 둘러볼 수 있어요.</p>
        <DemoStartButton className="pill">로그인 없이 체험하기</DemoStartButton>
        <small>대화 파일이 없어도 학습 자료로 시작할 수 있어요.</small>
      </div>
      <div className="ev" aria-hidden="true" />
    </div>
  );
}

export default LandingEnd;
