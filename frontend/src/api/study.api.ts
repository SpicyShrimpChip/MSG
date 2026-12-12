import { queryOptions } from '@tanstack/react-query';
import type { ConceptStudy } from '@/types';
// 목업 데이터(@/mocks)는 파일 맨 위에서 가져오지 않고 체험·목업 모드에서 부를 때만 import()로 불러온다
// (실제 사용자의 첫 화면 묶음에 넣지 않게)
// 스토어 배럴(화면 모드 등 window 사용)까지 불러오지 않도록 파일을 직접 가져온다
import { isMockData } from '@/store/useDemoStore';
import { request } from './request';

// 자료의 개념별 학습 상태. 자료 하나는 conceptStudiesQuery, 확인 퀴즈를 내면 이 키 전체를 무효화한다
export const STUDY_QUERY_KEY = ['concept-study'] as const;

// 자료 하나의 개념별 학습 상태. 개념 탭과 확인 퀴즈 결과가 같은 캐시를 쓴다
export const conceptStudiesQuery = (materialId: number) =>
  queryOptions({
    queryKey: [...STUDY_QUERY_KEY, materialId],
    queryFn: () => getConceptStudies(materialId),
  });

// 자료의 핵심 개념마다 학습 기록·확인 퀴즈 결과 (Swagger `개념 학습 기록`). 목업은 브라우저에만 저장하고 서버로 보내지 않는다
export function getConceptStudies(materialId: number): Promise<ConceptStudy[]> {
  if (isMockData())
    return import('@/mocks').then((m) => m.mockGetConceptStudies(materialId));
  return request<ConceptStudy[]>({
    method: 'GET',
    url: `/materials/${materialId}/concepts/progress`,
  });
}

// 학습 완료 (공부했다는 기록일 뿐, 이해 여부·숙련도는 바꾸지 않는다). 여러 번 보내도 기록은 하나다
export function completeConceptStudy(
  materialId: number,
  conceptId: string,
): Promise<ConceptStudy> {
  if (isMockData())
    return import('@/mocks').then((m) =>
      m.mockCompleteConceptStudy(materialId, conceptId),
    );
  return request<ConceptStudy>({
    method: 'POST',
    url: `/materials/${materialId}/concepts/progress`,
    data: { conceptId },
  });
}
