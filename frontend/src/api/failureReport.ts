import { isAxiosError } from 'axios';
import { useAuthStore } from '@/store/useAuthStore';
// 스토어 배럴(화면 모드 등 window 사용)까지 불러오지 않도록 파일을 직접 가져온다
import { isMockData } from '@/store/useDemoStore';
import { api } from './axios';

// 서버에 알리는 요청 실패 하나 (백엔드 ClientFailureRequest와 같은 모양). 누가 보냈는지·본문·쿼리는 담지 않는다
export interface ClientFailureReport {
  method: string;
  path: string;
  status: number;
  kind: 'TIMEOUT' | 'NETWORK' | 'SERVER';
  elapsedMs: number;
  mobile: boolean;
}

const REPORT_URL = '/client-failures';
const METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);
const MAX_PATH_LENGTH = 150;

// 숫자·긴 16진 id 조각을 {id}로 바꾼다 (누구의 자료인지 알 수 없게, 서버도 한 번 더 바꾼다)
function normalizePath(url: string): string {
  const path = url.split('?')[0];
  return `/api${path}`.replace(/\/(\d+|[0-9a-fA-F-]{16,})(?=\/|$)/g, '/{id}');
}

// 시간 초과·네트워크 끊김·서버 5xx만 알린다. 서버가 정상으로 거절한 4xx와 알리기 요청 자체의 실패는 null
export function failureReport(
  error: unknown,
  elapsedMs: number,
  mobile: boolean,
): ClientFailureReport | null {
  if (!isAxiosError(error) || !error.config?.url) return null;
  const { url } = error.config;
  if (url.startsWith('http') || url.startsWith(REPORT_URL)) return null;
  const method = (error.config.method ?? 'get').toUpperCase();
  if (!METHODS.has(method)) return null;
  const path = normalizePath(url);
  if (path.length > MAX_PATH_LENGTH) return null;

  let kind: ClientFailureReport['kind'];
  let status = 0;
  if (!error.response) {
    kind =
      error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT'
        ? 'TIMEOUT'
        : 'NETWORK';
  } else if (error.response.status >= 500) {
    kind = 'SERVER';
    status = error.response.status;
  } else {
    return null;
  }
  return {
    method,
    path,
    status,
    kind,
    elapsedMs: Math.max(0, Math.round(elapsedMs)),
    mobile,
  };
}

export function isMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const data = (
    navigator as Navigator & { userAgentData?: { mobile: boolean } }
  ).userAgentData;
  return data?.mobile ?? /Mobi|Android/i.test(navigator.userAgent);
}

// 알린다. 체험 중이거나 로그인 전이면 보내지 않고, 알리기가 실패해도 화면에는 아무 영향이 없다
export function sendFailureReport(report: ClientFailureReport): void {
  if (isMockData() || !useAuthStore.getState().accessToken) return;
  void api.post(REPORT_URL, report).catch(() => undefined);
}
