import { MessageSquareText } from 'lucide-react';
import { FeedbackLink } from '@/components/common';
import { cn } from '@/utils';

// 테스트 기간에만 여는 창구라 눈에 띄게 둔다: 왜 있는지(테스트 중) + 할 일(의견·오류 보내기) 두 줄.
// variant="floating"은 넓은 화면(lg 이상) 오른쪽 아래에 늘 떠 있는 단추, "menu"는 좁은 화면 메뉴 안 칸이다
// (좁은 화면은 꽉 찬 버튼과 겹쳐서 띄우지 않는다). 인쇄(PDF로 받기)에서는 뺀다
function FeedbackButton({
  variant = 'floating',
}: {
  variant?: 'floating' | 'menu';
}) {
  const floating = variant === 'floating';
  return (
    <FeedbackLink
      className={cn(
        'flex items-center gap-3 print:hidden',
        floating
          ? 'fixed right-6 bottom-6 z-30 rounded-2xl bg-primary py-3 pr-5 pl-4 text-on-primary shadow-xl shadow-shade/20 transition-colors hover:bg-primary-hover max-lg:hidden'
          : 'rounded-xl bg-primary-soft px-4 py-3 text-heading',
      )}
    >
      <MessageSquareText
        size={20}
        aria-hidden="true"
        className={cn('shrink-0', !floating && 'text-primary')}
      />
      <span className="flex flex-col text-left">
        <span
          className={cn(
            'text-caption',
            floating ? 'opacity-85' : 'text-ink-soft',
          )}
        >
          사용자 테스트 중이에요
        </span>
        <span className="text-body font-semibold">의견·오류 보내기</span>
      </span>
    </FeedbackLink>
  );
}

export default FeedbackButton;
