import { useState, type ReactNode } from 'react';
import { Card } from '@/components';
import { cn } from '@/utils';
import LayoutReasonPopover from './LayoutReasonPopover';

interface PanelProps {
  title: string;
  // 제목 아래 짧은 설명
  description?: string;
  // 동적 배치에서 이 영역이 이 위치·크기인 이유 (AI). 기본 배치면 없음
  layoutReason?: string | null;
  // 인쇄에서 쪽 경계에 걸려도 그대로 나눌지. 여러 쪽에 걸치는 긴 영역(개념 목록)은 true로 둬서
  // 통째로 다음 쪽으로 밀려 앞 쪽이 비지 않게 하고, 대신 안의 줄마다 잘리지 않게 한다
  splitInPrint?: boolean;
  children: ReactNode;
}

// 영역 설명. 휴대폰에서는 긴 설명(규칙 안내 등)이 화면을 덮어 두 줄까지만 보이고 "더 보기"로 펼친다. PC·인쇄는 늘 다 보인다
const LONG_DESCRIPTION = 70;

function PanelDescription({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > LONG_DESCRIPTION;
  return (
    <>
      <p
        className={cn(
          'text-caption text-ink-muted',
          long && !open && 'max-sm:line-clamp-2 print:line-clamp-none',
        )}
      >
        {text}
      </p>
      {long && (
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="-my-2 self-start py-2 text-caption font-medium text-primary hover:underline sm:hidden print:hidden"
        >
          {open ? '접기' : '더 보기'}
        </button>
      )}
    </>
  );
}

// 대시보드 영역 하나: 공통 Card + 제목 줄 + 배치 이유 말풍선.
// h-full은 나란히 놓인 두 영역의 높이를 맞추려는 것이다. 인쇄에서는 끈다: 줄이 다음 쪽으로 통째로 밀리면
// 상자 높이가 늘어나지 않아 넘친 줄 위로 다음 영역이 겹쳐 찍힌다.
// 인쇄에서 영역이 쪽 경계에서 잘리지 않게 한다(긴 영역은 splitInPrint)
function Panel({
  title,
  description,
  layoutReason,
  splitInPrint = false,
  children,
}: PanelProps) {
  return (
    <Card
      as="section"
      className={cn(
        'flex h-full min-w-0 flex-col gap-4 p-4 sm:p-6 print:h-auto',
        !splitInPrint && 'print:break-inside-avoid',
      )}
    >
      <div className="flex flex-col items-start gap-2 sm:flex-row sm:justify-between sm:gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="text-lg font-semibold text-heading">{title}</h2>
          {description && <PanelDescription text={description} />}
        </div>
        {layoutReason && (
          <LayoutReasonPopover title={title} reason={layoutReason} />
        )}
      </div>
      {children}
    </Card>
  );
}

export default Panel;
