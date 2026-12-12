import { lazy, Suspense } from 'react';
// 첫 화면에 실리는 파일이라 묶음(index.ts) 대신 파일을 직접 가져온다 (묶음을 거치면 다른 화면 코드까지 첫 화면에 실린다)
import LoadingFallback from '@/components/common/LoadingFallback';
import {
  NO_BACKEND,
  hasSessionHint,
  useAuthStore,
  useDemoStore,
} from '@/store';
import MainPage from './MainPage';

// 홈은 로그인한 사람만 보므로 처음 방문(랜딩)에 코드를 같이 받지 않는다
const loadHomePage = () => import('@/pages/home/HomePage');
const HomePage = lazy(loadHomePage);

// 체험 중이거나 로그인한 적 있는 브라우저(세션을 되살릴 것)는 세션 복원을 기다리지 않고 홈 코드를 미리 받는다
// (복원이 끝난 뒤에야 받기 시작하면 요청 두 번을 차례로 기다린다). 조건은 restoreSession과 같고,
// 로그인한 적 없는 방문자는 받지 않는다. 실패하면 화면을 그릴 때 다시 받는다
if (useDemoStore.getState().active || (!NO_BACKEND && hasSessionHint())) {
  loadHomePage().catch(() => {});
}

// 주소 "/": 로그인했거나 체험 중이면 내 학습 홈, 아니면 소개 랜딩
function IndexRoute() {
  const status = useAuthStore((state) => state.status);
  const demoActive = useDemoStore((state) => state.active);

  if (demoActive || status === 'authenticated') {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <HomePage />
      </Suspense>
    );
  }
  // 새로고침 뒤 세션을 되살리는 동안 랜딩을 잠깐 보여 주면 홈으로 바뀌며 깜박인다.
  // 로그인한 적이 없는 브라우저는 곧바로 anonymous가 되어 기다리지 않는다
  if (status === 'unknown') return <LoadingFallback />;
  return <MainPage />;
}

export default IndexRoute;
