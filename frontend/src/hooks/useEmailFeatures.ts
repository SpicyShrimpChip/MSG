import { useQuery } from '@tanstack/react-query';
import { EMAIL_FEATURES_QUERY_KEY, getEmailFeatures } from '@/api';
import { NO_BACKEND, useDemoStore } from '@/store';

// 이메일 인증 기능 상태. 백엔드가 없는 빌드·체험 중에는 묻지 않는다(data가 없다).
// 서버 스위치를 켜고 끄면 바뀌므로 오래 두지 않는다. 실패하면 data가 없고, 가입 화면은 서버 응답(400)으로 다시 알게 된다
export function useEmailFeatures() {
  const demoActive = useDemoStore((state) => state.active);
  return useQuery({
    queryKey: EMAIL_FEATURES_QUERY_KEY,
    queryFn: getEmailFeatures,
    enabled: !NO_BACKEND && !demoActive,
    staleTime: 60_000,
    retry: false,
  });
}
