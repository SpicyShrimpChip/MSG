import { isAxiosError, type AxiosRequestConfig } from 'axios';
import type { ApiResponse } from '@/types';
import { api } from './axios';
import {
  failureReport,
  isMobileDevice,
  sendFailureReport,
} from './failureReport';

// 화면에 그대로 보여 줄 수 있는 문구를 담은 API 오류.
// data: 실패 응답에 실린 data (예: 대화 가져오기 422의 저장하지 않은 대화 목록). 대부분은 없다
export class ApiError extends Error {
  status?: number;
  data?: unknown;

  constructor(message: string, status?: number, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

// AI를 기다리는 요청(퀴즈 만들기·채점·자료 개념)의 timeout. 배포에서는 Vercel이 /api를 백엔드로 넘기며
// 첫 응답을 120초까지만 기다리므로, 서버 시간 예산(app.quiz.*-deadline 등 100초)보다 길고 120초보다 짧게 둔다
export const AI_REQUEST_TIMEOUT_MS = 115_000;

// 인증 코드 메일을 보내는 요청(가입 코드·비밀번호 재설정 코드·로그인 확인 코드)의 timeout. 서버는 메일을 다 보낸 뒤 응답하고,
// SMTP 연결 5초·응답 10초(application.yaml spring.mail)까지 기다리므로 기본 5초로는 메일은 갔는데 화면만 실패로 보일 수 있다
export const MAIL_REQUEST_TIMEOUT_MS = 30_000;

export const TIMEOUT_MESSAGE =
  '응답이 오래 걸려 기다리기를 멈췄어요. 서버에서는 아직 처리하고 있을 수 있으니 잠시 뒤 다시 확인해 주세요.';

const DEFAULT_ERROR_MESSAGE =
  '요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.';

// 공통 응답에서 data만 꺼낸다. success가 false면 서버 메시지로 오류를 던진다
export function unwrap<T>(body: ApiResponse<T>): T {
  if (!body.success) {
    throw new ApiError(body.message || DEFAULT_ERROR_MESSAGE);
  }
  return body.data;
}

// 통신 실패(4xx·5xx, 시간 초과, 네트워크)를 ApiError로 바꾼다
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (isAxiosError<Partial<ApiResponse<unknown>>>(error)) {
    if (!error.response) {
      // 시간 초과는 연결 문제가 아니다. 서버는 요청을 계속 처리하고 있을 수 있다
      if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
        return new ApiError(TIMEOUT_MESSAGE);
      }
      return new ApiError(
        '서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.',
      );
    }
    // 앞단 프록시(Vercel)가 백엔드를 기다리다 낸 504는 서버 응답 형식(success)이 없다.
    // 서버는 아직 처리하고 있을 수 있으므로 시간 초과와 같게 다룬다(화면이 결과를 다시 확인한다)
    if (
      error.response.status === 504 &&
      typeof error.response.data?.success !== 'boolean'
    ) {
      return new ApiError(TIMEOUT_MESSAGE);
    }
    return new ApiError(
      error.response.data?.message || DEFAULT_ERROR_MESSAGE,
      error.response.status,
      error.response.data?.data ?? undefined,
    );
  }
  return new ApiError(DEFAULT_ERROR_MESSAGE);
}

// 모든 API 함수는 이 함수로 요청한다. 성공하면 data만 돌려준다.
// 시간 초과·네트워크 끊김·서버 5xx는 서버에 익명으로 알린다(서버 기록에 안 남는 실패를 보려고, failureReport.ts)
export async function request<T>(config: AxiosRequestConfig): Promise<T> {
  const started = performance.now();
  try {
    const response = await api.request<ApiResponse<T>>(config);
    return unwrap(response.data);
  } catch (error) {
    const report = failureReport(
      error,
      performance.now() - started,
      isMobileDevice(),
    );
    if (report) sendFailureReport(report);
    throw toApiError(error);
  }
}
