import { ApiError } from '@/api/request';
import type { ConversationImport, ConversationImportResult } from '@/types';
import { mockDelay } from './delay';

// 서버(PersonalInfoDetector)가 하는 개인정보 재검사를 흉내 낸다: 가리지 않은 개인정보가 남은 대화가 하나라도 있으면
// 요청 전체를 저장하지 않고 422와 그 대화 목록을 돌려준다
export async function mockImportConversations(
  input: ConversationImport,
): Promise<ConversationImportResult> {
  // 가리기 규칙은 러스트 WebAssembly에 있다. 목업 묶음은 모든 화면이 받으므로 가리기 코드는 여기서 필요할 때만 불러온다
  // (가져오기 화면이 이미 불러왔으면 그대로 쓴다)
  const [{ loadConversationCore }, { maskText }] = await Promise.all([
    import('@/utils/conversation/core'),
    import('@/utils/conversation/mask'),
  ]);
  await loadConversationCore();
  const rejected = input.conversations
    .filter(({ title, messages }) =>
      [title, ...messages.map((message) => message.text)].some(
        (text) => maskText(text).matches.length > 0,
      ),
    )
    .map(({ clientId }) => ({
      clientId,
      reason:
        '개인정보로 보이는 글이 남아 있어 저장하지 않았어요. 가린 내용을 다시 확인해 주세요.',
    }));
  await mockDelay(null, 600);
  if (rejected.length > 0) {
    throw new ApiError(
      '저장할 수 없는 대화가 있어 이번에 보낸 대화를 저장하지 않았어요.',
      422,
      { rejected },
    );
  }
  return {
    importedCount: input.conversations.length,
    importCompleted: input.requestIndex === input.requestCount,
  };
}
