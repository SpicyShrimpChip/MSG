import type { ParsedConversation } from './types';

// 대화 처리 파일 여러 곳에서 같이 쓰는 작은 함수. Web Worker에서도 읽으므로 다른 파일을 가져오지 않는다

// JSON에서 읽은 값이 (배열이 아닌) 객체인지
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// 글자를 정규식에 그대로 넣을 수 있게 특수 문자를 이스케이프한다 (가린 표시·키워드 칠하기용. 가리기 자체는 러스트 WASM이 한다).
// 키워드 찾기(filter.ts)가 가리기 파일(mask.ts → WASM)을 끌고 오지 않도록 여기 둔다
export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// 줄바꿈·여러 칸 공백을 한 칸으로 (앞뒤 글 한 줄 미리보기용)
export const oneLine = (text: string) => text.replace(/\s+/g, ' ');

const UNTITLED = '제목 없는 대화';
// 첫 질문으로 만드는 제목의 최대 글자 수
const TITLE_MAX_LENGTH = 40;

// 제목이 없는 대화는 첫 질문 앞부분으로 제목을 만든다 (Claude·Gemini는 제목 없는 대화가 있다)
export function titleFromMessages(
  messages: ParsedConversation['messages'],
): string {
  const first = messages.find((message) => message.role === 'user');
  const line = oneLine(first?.text ?? '').trim();
  if (!line) return UNTITLED;
  return line.length > TITLE_MAX_LENGTH
    ? `${line.slice(0, TITLE_MAX_LENGTH).trimEnd()}…`
    : line;
}

// 최신 대화가 앞, 날짜 없는 대화는 맨 뒤 (Array.prototype.sort 비교 함수)
export const compareLatestFirst = (
  a: ParsedConversation,
  b: ParsedConversation,
) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '');

interface LowerCasedText {
  title: string;
  messages: string[];
}

// 대화별 소문자 글. 대화 객체는 읽은 뒤 바꾸지 않으므로 한 번 만든 것을 다시 쓴다
// (고르기 화면은 체크·검색할 때마다 모든 대화를 훑는다)
const lowerCased = new WeakMap<ParsedConversation, LowerCasedText>();

// 제목과 메시지를 각각 소문자로 바꾼 글 (대소문자 무시 검색·키워드 찾기용)
export function lowerCasedTextOf(
  conversation: ParsedConversation,
): LowerCasedText {
  let cached = lowerCased.get(conversation);
  if (!cached) {
    cached = {
      title: conversation.title.toLowerCase(),
      messages: conversation.messages.map((message) =>
        message.text.toLowerCase(),
      ),
    };
    lowerCased.set(conversation, cached);
  }
  return cached;
}
