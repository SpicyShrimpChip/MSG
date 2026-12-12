// 첫 화면에 실리는 파일이라 묶음(index.ts) 대신 파일을 직접 가져온다 (묶음을 거치면 다른 화면 코드까지 첫 화면에 실린다)
import { cn } from '@/utils/cn';

interface SkeletonProps {
  className?: string;
}

// 불러오는 동안 실제 모양을 닮은 회색 틀. 크기는 className으로 정한다 (화면 읽기 프로그램에는 숨긴다)
function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse rounded-lg bg-surface-muted', className)}
    />
  );
}

export default Skeleton;
