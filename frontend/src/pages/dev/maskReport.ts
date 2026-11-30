// 개발 전용 /dev/mask 화면의 계산. 실제 가져오기와 같은 함수(WASM 가리기, 키워드 고르기)를 그대로 부른다
import { keywordTargets, matchKeywords } from '@/utils/conversation/filter';
import {
  MASK_LABELS,
  maskText,
  type MaskKind,
} from '@/utils/conversation/mask';

// 쉼표·줄바꿈으로 나눈 값 (키워드·이름 입력칸)
export function splitList(raw: string): string[] {
  return raw
    .split(/[,\n]/)
    .map((value) => value.trim())
    .filter((value) => value.length > 0);
}

export interface MaskReportSpot {
  kind: MaskKind;
  label: string;
  original: string;
  // 가린 결과 글 안의 위치 (목록의 key)
  start: number;
}

export interface MaskReport {
  masked: string;
  spots: MaskReportSpot[];
  // 등록한 키워드 (정리한 모양)
  keywords: string[];
  // 가리기 전 글에서 찾은 키워드 (가져오기 화면이 대화를 고를 때)
  matchedBefore: string[];
  // 가린 글에서 찾은 키워드 (서버 분석이 메시지를 고를 때, TermMatch)
  matchedAfter: string[];
}

// loadConversationCore()를 기다린 뒤에 부른다
export function buildMaskReport(
  text: string,
  keywordInput: string,
  nameInput: string,
): MaskReport {
  const { text: masked, matches } = maskText(text, {
    names: splitList(nameInput),
  });
  const targets = keywordTargets(splitList(keywordInput));
  return {
    masked,
    spots: matches.map((match) => ({
      kind: match.kind,
      label: MASK_LABELS[match.kind] ?? match.kind,
      original: match.original,
      start: match.start,
    })),
    keywords: targets.map((target) => target.keyword),
    matchedBefore: matchKeywords(text.toLowerCase(), targets),
    matchedAfter: matchKeywords(masked.toLowerCase(), targets),
  };
}
