import { useQuery } from '@tanstack/react-query';
import { SOCIAL_PROVIDERS_QUERY_KEY, getSocialProviders } from '@/api';
import { NO_BACKEND, useDemoStore } from '@/store';
import type { SocialProviderId } from '@/types';
import { SOCIAL_PROVIDERS, cn, socialStartUrl } from '@/utils';
import SocialProviderLogo from './SocialProviderLogo';

interface SocialLoginButtonsProps {
  // 로그인 뒤 돌아갈 화면 경로 (사이트 안 경로만, 아니면 첫 화면)
  returnTo?: string;
  // 다른 로그인 방법과 나누는 "또는" 선을 버튼 위(before)·아래(after)에 둔다. 버튼이 모두 숨으면 선도 숨는다
  divider: 'before' | 'after';
}

// 소셜 로그인 버튼(카카오, Google 순). 서버 목록(/api/auth/social/providers)에 있는 제공사만 보인다.
// 백엔드가 없는 빌드·체험 중에는 묻지 않고 숨긴다. 버튼 색·글자는 각 제공사 디자인 가이드를 따라 화면 모드와 상관없이 같다
function SocialLoginButtons({ returnTo, divider }: SocialLoginButtonsProps) {
  const demoActive = useDemoStore((state) => state.active);
  const { data: providers } = useQuery({
    queryKey: SOCIAL_PROVIDERS_QUERY_KEY,
    queryFn: getSocialProviders,
    enabled: !NO_BACKEND && !demoActive,
    staleTime: Infinity,
    retry: false,
  });
  const shown = SOCIAL_PROVIDERS.filter((id) => providers?.includes(id));
  if (NO_BACKEND || demoActive || shown.length === 0) return null;

  const line = (
    <div className="flex items-center gap-3 text-body text-ink-muted">
      <span aria-hidden="true" className="h-px flex-1 bg-line" />
      또는
      <span aria-hidden="true" className="h-px flex-1 bg-line" />
    </div>
  );

  return (
    <div className="flex flex-col gap-5">
      {divider === 'before' && line}
      <div className="flex flex-col gap-3">
        {shown.map((id) => (
          <ProviderButton key={id} provider={id} returnTo={returnTo} />
        ))}
      </div>
      {divider === 'after' && line}
    </div>
  );
}

function ProviderButton({
  provider,
  returnTo,
}: {
  provider: SocialProviderId;
  returnTo?: string;
}) {
  const start = () =>
    window.location.assign(socialStartUrl(provider, returnTo));
  const base =
    'flex h-12 w-full items-center justify-center gap-2 rounded-[12px] px-4 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

  if (provider === 'kakao') {
    // 카카오 디자인 가이드: 노란 배경, 검정 말풍선, 글자 85% 검정, 모서리 12px
    return (
      <button
        type="button"
        onClick={start}
        className={cn(
          base,
          'bg-[#FEE500] font-semibold text-[rgba(0,0,0,0.85)] transition-[filter] hover:brightness-95',
        )}
      >
        <SocialProviderLogo provider="kakao" />
        카카오 로그인
      </button>
    );
  }

  // Google 로그인 브랜드 가이드(밝은 버튼): 흰 배경, #747775 테두리, #1F1F1F 글자, 네 색 G 로고, "Google로 계속하기"
  return (
    <button
      type="button"
      onClick={start}
      className={cn(
        base,
        'border border-[#747775] bg-[#FFFFFF] font-medium text-[#1F1F1F] transition-colors hover:bg-[#F2F2F2]',
      )}
    >
      <SocialProviderLogo provider="google" />
      Google로 계속하기
    </button>
  );
}

export default SocialLoginButtons;
