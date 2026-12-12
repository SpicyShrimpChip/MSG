import type {
  AnalysisRunStart,
  ConceptFeedback,
  ConceptFeedbackInput,
  LatestAnalysis,
  ProviderStatus,
} from '@/types';
// 목업 데이터(@/mocks)는 파일 맨 위에서 가져오지 않고 체험·목업 모드에서 부를 때만 import()로 불러온다
// (실제 사용자의 첫 화면 묶음에 넣지 않게)
// 스토어 배럴(화면 모드 등 window 사용)까지 불러오지 않도록 파일을 직접 가져온다
import { isMockData } from '@/store/useDemoStore';
import { ApiError, request } from './request';

export const ANALYSIS_QUERY_KEY = ['analysis'] as const;

// 과목의 최근 분석 쿼리 키 (피드백을 바꾸면 이 키를 다시 불러 순서를 새로 받는다)
export const analysisLatestKey = (courseId: number) =>
  [...ANALYSIS_QUERY_KEY, 'latest', courseId] as const;

// 모델별 설정 여부
export function getProviders(): Promise<ProviderStatus[]> {
  if (isMockData()) return import('@/mocks').then((m) => m.mockGetProviders());
  return request<ProviderStatus[]>({
    method: 'GET',
    url: '/analysis/providers',
  });
}

// 과목의 최근 분석과 그 뒤의 진행 중·실패한 시도. 아직 분석한 적이 없으면(404) 둘 다 null
export async function getLatestAnalysis(
  courseId: number,
): Promise<LatestAnalysis> {
  if (isMockData())
    return import('@/mocks').then((m) => m.mockGetLatestAnalysis(courseId));
  try {
    return await request<LatestAnalysis>({
      method: 'GET',
      url: `/analysis/courses/${courseId}/runs/latest`,
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return { run: null, lastAttempt: null };
    }
    throw error;
  }
}

// 개념에 대한 내 생각 남기기 (있으면 바꾼다). AI 판단은 바뀌지 않고 추천 순서만 바뀐다
export function saveConceptFeedback(
  courseId: number,
  input: ConceptFeedbackInput,
): Promise<ConceptFeedback> {
  if (isMockData())
    return import('@/mocks').then((m) =>
      m.mockSaveConceptFeedback(courseId, input),
    );
  return request<ConceptFeedback>({
    method: 'PUT',
    url: `/analysis/courses/${courseId}/feedback`,
    data: input,
  });
}

// 내 생각 취소
export function deleteConceptFeedback(id: number): Promise<void> {
  if (isMockData())
    return import('@/mocks').then((m) => m.mockDeleteConceptFeedback(id));
  return request<void>({ method: 'DELETE', url: `/analysis/feedback/${id}` });
}

// 분석 시작. 서버는 확인만 하고 바로 돌려주며(202) 모델은 백그라운드에서 부른다. 결과는 getLatestAnalysis로 기다린다
export function startAnalysis(courseId: number): Promise<AnalysisRunStart> {
  if (isMockData())
    return import('@/mocks').then((m) => m.mockStartAnalysis(courseId));
  return request<AnalysisRunStart>({
    method: 'POST',
    url: `/analysis/courses/${courseId}/runs`,
  });
}
