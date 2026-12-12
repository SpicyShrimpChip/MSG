import { describe, expect, it } from 'vitest';
import { shouldRetryQuery } from './queryRetry';
import { ApiError, TIMEOUT_MESSAGE } from './request';

describe('shouldRetryQuery', () => {
  it('4xx는 다시 시도하지 않는다', () => {
    for (const status of [400, 401, 403, 404, 409, 422, 429, 499]) {
      expect(shouldRetryQuery(0, new ApiError('실패', status))).toBe(false);
    }
  });

  it('5xx는 한 번만 다시 시도한다', () => {
    expect(shouldRetryQuery(0, new ApiError('실패', 500))).toBe(true);
    expect(shouldRetryQuery(0, new ApiError('실패', 503))).toBe(true);
    expect(shouldRetryQuery(1, new ApiError('실패', 500))).toBe(false);
  });

  it('상태 코드가 없는 실패(시간 초과·네트워크)와 다른 오류는 한 번만 다시 시도한다', () => {
    expect(shouldRetryQuery(0, new ApiError(TIMEOUT_MESSAGE))).toBe(true);
    expect(shouldRetryQuery(1, new ApiError(TIMEOUT_MESSAGE))).toBe(false);
    expect(shouldRetryQuery(0, new Error('알 수 없는 오류'))).toBe(true);
    expect(shouldRetryQuery(1, new Error('알 수 없는 오류'))).toBe(false);
  });
});
