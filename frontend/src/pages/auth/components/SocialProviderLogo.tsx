import type { SocialProviderId } from '@/types';
import { cn } from '@/utils';

interface SocialProviderLogoProps {
  provider: SocialProviderId;
  // plain: 로그인 버튼 안(버튼 바탕이 이미 제공사 색).
  // badge: 화면 바탕 위(마이페이지). 카카오 말풍선은 검정이라 어두운 화면에서 안 보여 노란 바탕을 깐다
  variant?: 'plain' | 'badge';
  className?: string;
}

// 제공사 로고(카카오 말풍선, Google 네 색 G). 각 브랜드 가이드의 색을 그대로 써서 화면 모드와 상관없이 같다.
// 이름 글자와 함께 쓰므로 그림 자체는 화면 읽기 프로그램에서 숨긴다
function SocialProviderLogo({
  provider,
  variant = 'plain',
  className,
}: SocialProviderLogoProps) {
  if (provider === 'kakao') {
    const bubble = (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className={cn(
          'shrink-0',
          variant === 'badge' ? 'size-3.5' : 'size-5',
          variant === 'plain' && className,
        )}
        fill="#000000"
      >
        <path d="M12 3C6.48 3 2 6.54 2 10.9c0 2.8 1.86 5.27 4.66 6.67-.2.73-.74 2.68-.85 3.1-.13.52.19.51.4.37.17-.11 2.62-1.78 3.68-2.5.69.1 1.39.15 2.11.15 5.52 0 10-3.54 10-7.9S17.52 3 12 3Z" />
      </svg>
    );
    if (variant === 'plain') return bubble;
    return (
      <span
        aria-hidden="true"
        className={cn(
          'flex size-5 shrink-0 items-center justify-center rounded-[6px] bg-[#FEE500]',
          className,
        )}
      >
        {bubble}
      </span>
    );
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 48 48"
      className={cn('size-5 shrink-0', className)}
    >
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

export default SocialProviderLogo;
