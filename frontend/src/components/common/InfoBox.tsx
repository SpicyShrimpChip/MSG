import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

// 아이콘 없는 연한 회색 안내 한 줄(체험 모드 알림, 막힌 이유 등). 아이콘과 목록이 필요하면 Notice
function InfoBox({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <p
      className={cn(
        'rounded-xl bg-surface-muted px-4 py-3 text-body text-ink-soft',
        className,
      )}
    >
      {children}
    </p>
  );
}

export default InfoBox;
