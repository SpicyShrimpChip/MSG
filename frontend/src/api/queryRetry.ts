import { ApiError } from './request';

// 조회(React Query)를 다시 시도할지 정한다 (main.tsx의 QueryClient 기본값).
// 4xx(잘못된 요청·권한 없음·없음·호출 한도 등)는 다시 보내도 같은 답이 오므로 바로 오류를 보여 주고,
// 그 밖(5xx, 시간 초과, 네트워크)은 한 번만 다시 시도한다
export function shouldRetryQuery(
  failureCount: number,
  error: unknown,
): boolean {
  if (
    error instanceof ApiError &&
    error.status !== undefined &&
    error.status >= 400 &&
    error.status < 500
  ) {
    return false;
  }
  return failureCount < 1;
}
