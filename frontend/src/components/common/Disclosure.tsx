import { useId, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/utils';

interface DisclosureProps {
  // 접힌 상태에서 보이는 단추 글. 펼쳐도 같은 글이고, 열림 여부는 화살표와 aria-expanded로 알린다
  label: string;
  children: ReactNode;
  defaultOpen?: boolean;
  // 인쇄(PDF로 받기)할 때 접혀 있어도 내용을 찍을지. 단추는 인쇄에서 빠진다
  printOpen?: boolean;
  className?: string;
}

// "자세히 보기"처럼 참고 내용을 접어 두는 칸. 늘 봐야 하는 상태·버튼은 밖에 두고, 읽을거리만 안에 넣는다.
// 키보드로 열고 닫을 수 있고(버튼), 화면 읽기 프로그램에는 aria-expanded·aria-controls로 알린다
function Disclosure({
  label,
  children,
  defaultOpen = false,
  printOpen = false,
  className,
}: DisclosureProps) {
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = useId();
  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => setOpen((value) => !value)}
        // 글자 줄 높이만큼만 눌려 휴대폰에서 누르기 어려워서, 위아래 여백으로 누르는 영역만 키운다(자리는 그대로)
        className="-my-2 inline-flex items-center gap-1.5 self-start py-2 text-body font-medium text-primary hover:underline print:hidden"
      >
        {label}
        <ChevronDown
          size={16}
          aria-hidden="true"
          className={cn('transition-transform', open && 'rotate-180')}
        />
      </button>
      {/* hidden 속성은 Tailwind 기본 스타일이 !important로 숨겨 인쇄에서 펼칠 수 없어 클래스로 숨긴다 */}
      <div
        id={bodyId}
        className={cn(!open && 'hidden', printOpen && 'print:block')}
      >
        {children}
      </div>
    </div>
  );
}

export default Disclosure;
