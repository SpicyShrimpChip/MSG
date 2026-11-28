import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios';
import { describe, expect, it } from 'vitest';
import { failureReport } from './failureReport';

const config = (method: string, url: string) => ({
  method,
  url,
  headers: new AxiosHeaders(),
});

const withStatus = (
  method: string,
  url: string,
  status: number,
): AxiosError => {
  const c = config(method, url);
  return new AxiosError('fail', 'ERR_BAD_RESPONSE', c, null, {
    status,
    statusText: '',
    headers: {},
    config: c,
    data: {},
  } as AxiosResponse);
};

describe('failureReport', () => {
  it('시간 초과는 숫자 id를 지운 경로로 알린다', () => {
    const error = new AxiosError(
      'timeout',
      'ECONNABORTED',
      config('post', '/analysis/courses/12/runs'),
    );
    expect(failureReport(error, 115_000, true)).toEqual({
      method: 'POST',
      path: '/api/analysis/courses/{id}/runs',
      status: 0,
      kind: 'TIMEOUT',
      elapsedMs: 115_000,
      mobile: true,
    });
  });

  it('응답이 없으면 네트워크 실패로, 5xx는 서버 실패로 알린다', () => {
    const network = new AxiosError(
      'Network Error',
      'ERR_NETWORK',
      config('get', '/materials'),
    );
    expect(failureReport(network, 30, false)).toMatchObject({
      kind: 'NETWORK',
      status: 0,
    });
    expect(
      failureReport(
        withStatus('get', '/quizzes/7?page=2', 504),
        120_000,
        false,
      ),
    ).toMatchObject({ kind: 'SERVER', status: 504, path: '/api/quizzes/{id}' });
  });

  it('4xx처럼 서버가 정상으로 거절한 것은 알리지 않는다', () => {
    expect(
      failureReport(withStatus('post', '/materials', 400), 10, false),
    ).toBeNull();
    expect(failureReport(withStatus('get', '/me', 401), 10, false)).toBeNull();
    expect(failureReport(new Error('x'), 10, false)).toBeNull();
  });

  it('알리기 요청 자체의 실패는 다시 알리지 않는다', () => {
    const error = new AxiosError(
      'Network Error',
      'ERR_NETWORK',
      config('post', '/client-failures'),
    );
    expect(failureReport(error, 10, false)).toBeNull();
  });
});
