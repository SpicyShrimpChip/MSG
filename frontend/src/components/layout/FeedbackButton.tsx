import { MessageSquareText } from 'lucide-react';
import { FeedbackLink } from '@/components/common';

// 테스트 기간에만 여는 창구라 눈에 띄게 둔다. 어디서나 같은 이름("의견·오류 보내기")을 쓴다.
// variant="floating"은 넓은 화면(lg 이상) 오른쪽 아래에 늘 떠 있는 단추(왜 있는지 "사용자 테스트 중이에요"를 위에 한 줄 더).
// 맨 끝 자리는 맨 위로 단추(ScrollToTopButton, 44px + 간격 12px) 몫이라 그 위에 두고, 그 단추가 나타나고 사라져도 움직이지 않는다.
// 테스트가 끝나 이 단추를 없애도 맨 위로 단추는 그대로다.
// "header"는 좁은 화면 상단바의 작은 단추다(좁은 화면은 아래쪽 꽉 찬 버튼과 겹쳐서 띄우지 않는다). 인쇄에서는 뺀다
function FeedbackButton({
  variant = 'floating',
}: {
  variant?: 'floating' | 'header';
}) {
  if (variant === 'header') {
    return (
      <FeedbackLink className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-primary px-3 text-caption font-semibold whitespace-nowrap text-on-primary transition-colors hover:bg-primary-hover max-[359px]:px-2.5 max-[359px]:text-xs lg:hidden print:hidden max-[359px]:[&>svg]:hidden">
        {/* 아주 좁은 폰(360px 미만)은 상단바 한 줄에 들어가게 아이콘을 뺀다 */}
        <MessageSquareText size={15} aria-hidden="true" />
        의견·오류 보내기
      </FeedbackLink>
    );
  }
  return (
    <FeedbackLink className="fixed right-6 bottom-20 z-30 flex items-center gap-3 rounded-2xl bg-primary py-3 pr-5 pl-4 text-on-primary shadow-xl shadow-shade/20 transition-colors hover:bg-primary-hover max-lg:hidden print:hidden">
      <MessageSquareText size={20} aria-hidden="true" className="shrink-0" />
      <span className="flex flex-col text-left">
        <span className="text-caption opacity-85">사용자 테스트 중이에요</span>
        <span className="text-body font-semibold">의견·오류 보내기</span>
      </span>
    </FeedbackLink>
  );
}

export default FeedbackButton;
