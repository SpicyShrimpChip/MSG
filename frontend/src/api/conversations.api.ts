import type { ConversationImport, ConversationImportResult } from '@/types';
// 목업 데이터(@/mocks)는 파일 맨 위에서 가져오지 않고 체험·목업 모드에서 부를 때만 import()로 불러온다
// (실제 사용자의 첫 화면 묶음에 넣지 않게)
// 스토어 배럴(화면 모드 등 window 사용)까지 불러오지 않도록 파일을 직접 가져온다
import { isMockData } from '@/store/useDemoStore';
import { request } from './request';

// 확정: Swagger `대화 가져오기`. 개인정보가 남은 대화가 있으면 422이고, ApiError.data에 ConversationImportRejection이 있다
export function importConversations(
  input: ConversationImport,
): Promise<ConversationImportResult> {
  if (isMockData())
    return import('@/mocks').then((m) => m.mockImportConversations(input));
  return request<ConversationImportResult>({
    method: 'POST',
    url: '/conversations',
    data: input,
    // 대화 본문이 길어 기본 5초보다 오래 걸릴 수 있다
    timeout: 30_000,
  });
}
