import type { SearchResult } from '@/types';
// 목업 데이터(@/mocks)는 파일 맨 위에서 가져오지 않고 체험·목업 모드에서 부를 때만 import()로 불러온다
// (실제 사용자의 첫 화면 묶음에 넣지 않게)
// 스토어 배럴(화면 모드 등 window 사용)까지 불러오지 않도록 파일을 직접 가져온다
import { isMockData } from '@/store/useDemoStore';
import { request } from './request';

export const SEARCH_QUERY_KEY = ['search'] as const;

// 통합 검색 (Swagger `검색`). 내 과목·자료·자료 핵심 개념과 공지 제목에서 찾는다(대소문자·띄어쓰기 무시, 자료 본문은 찾지 않음)
export function search(query: string): Promise<SearchResult> {
  if (isMockData()) return import('@/mocks').then((m) => m.mockSearch(query));
  return request<SearchResult>({
    method: 'GET',
    url: '/search',
    params: { q: query },
  });
}
