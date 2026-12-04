import type { ClaudeManifest } from './manifest';
import { compareLatestFirst } from './shared';
import type {
  ConversationMessage,
  ParseResult,
  ParsedConversation,
} from './types';

export interface FileParseResult {
  fileName: string;
  result: ParseResult;
}

export interface MergedImport {
  // 최신 대화가 위로
  conversations: ParsedConversation[];
  // 글이 없거나 형식이 달라 파서가 건너뛴 대화 수 (모든 파일 합계)
  skippedCount: number;
  // 여러 파일에 같은 대화가 들어 있어 하나로 합친 수
  duplicateCount: number;
  // 읽지 못한 파일과 그 이유 (화면에 그대로 보여 준다). manifest가 있으면 오류가 아니라 받기 안내
  errors: {
    fileName: string;
    title: string;
    message: string;
    manifest?: ClaudeManifest;
  }[];
  // 오류는 아니지만 알려 줄 것 (회색 안내): 대화 없는 파일을 건너뜀, 잘린 zip 등
  notices: { fileName: string; message: string }[];
}

// 같은 서비스의 같은 대화 id면 같은 대화로 본다
export const conversationKey = (conversation: ParsedConversation) =>
  `${conversation.source}:${conversation.id}`;

// 파일 여러 개(ChatGPT는 conversations-000.json처럼 나뉘기도 한다)의 파싱 결과를 하나로 합친다
export function mergeParseResults(files: FileParseResult[]): MergedImport {
  const byKey = new Map<string, ParsedConversation>();
  let skippedCount = 0;
  let duplicateCount = 0;
  const errors: MergedImport['errors'] = [];

  for (const { fileName, result } of files) {
    if (!result.ok) {
      errors.push({
        fileName,
        title: result.title,
        message: result.message,
        manifest: result.manifest,
      });
      continue;
    }
    skippedCount += result.skippedCount;
    for (const conversation of result.conversations) {
      const key = conversationKey(conversation);
      if (byKey.has(key)) {
        duplicateCount += 1;
        continue;
      }
      byKey.set(key, conversation);
    }
  }

  const trimmed = dropCopiedPrefixes([...byKey.values()]);
  duplicateCount += trimmed.dropped;

  // 날짜가 없는 대화는 맨 뒤로
  const conversations = trimmed.conversations.sort(compareLatestFirst);
  return { conversations, skippedCount, duplicateCount, errors, notices: [] };
}

const sameMessage = (a: ConversationMessage, b: ConversationMessage) =>
  a.role === b.role && a.text === b.text;

// ChatGPT 브랜치 대화는 원본의 앞부분을 그대로 복사해 가져서, 같이 올라오면 같은 질문이 두 번 읽힌다.
// 앞부분이 똑같은 원본이 이 가져오기 안에 있을 때만 복사분을 빼고 분기 뒤 메시지만 남긴다
// (원본이 없으면 그 내용을 읽을 곳이 여기뿐이라 그대로 둔다). 분기 뒤 새 메시지가 없으면 대화를 뺀다.
// 브랜치끼리는 서로의 원본으로 치지 않는다(원본이 없는 채 브랜치 둘이 서로 앞부분을 빼면 내용이 사라진다)
function dropCopiedPrefixes(conversations: ParsedConversation[]) {
  let dropped = 0;
  const result: ParsedConversation[] = [];

  for (const conversation of conversations) {
    const { copiedPrefixCount: count, ...rest } = conversation;
    if (!count) {
      result.push(rest);
      continue;
    }
    const prefix = conversation.messages.slice(0, count);
    const hasOriginal = conversations.some(
      (other) =>
        !other.copiedPrefixCount &&
        other.source === conversation.source &&
        other.messages.length >= count &&
        prefix.every((message, index) =>
          sameMessage(message, other.messages[index]),
        ),
    );
    if (!hasOriginal) {
      result.push(rest);
      continue;
    }
    const messages = conversation.messages.slice(count);
    if (messages.length === 0) dropped += 1;
    else result.push({ ...rest, messages });
  }
  return { conversations: result, dropped };
}
