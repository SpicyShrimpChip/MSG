import type { ReactNode } from 'react';
import { FEEDBACK_URL } from '@/constants';

interface FeedbackLinkProps {
  className?: string;
  children?: ReactNode;
}

// 의견·오류 신고 폼으로 가는 링크. 쓰던 화면을 잃지 않게 새 탭으로 연다. 폼 주소가 없으면(테스트 기간 밖) 그리지 않는다
function FeedbackLink({
  className,
  children = '의견·오류 보내기',
}: FeedbackLinkProps) {
  if (!FEEDBACK_URL) return null;
  return (
    <a
      href={FEEDBACK_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
    >
      {children}
      <span className="sr-only">(새 탭에서 열림)</span>
    </a>
  );
}

export default FeedbackLink;
