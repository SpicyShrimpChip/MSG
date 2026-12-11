import type {
  StudySummary,
  StudySummaryInput,
  StudySummaryPurpose,
} from '@/types';
import { ApiError } from '@/api/request';
import { mockDelay } from './delay';

// 체험 모드 예시 요약 (자료 1 "빛과 색 필기", 시험 대비). 직접 쓴 예시이고 실제 AI가 만든 결과가 아니다.
// 서버 응답과 같은 모양으로 원문 근거 / AI 보충 / 확인 실패를 섞어 화면 표시를 확인할 수 있게 했다
const SAMPLE: StudySummary = {
  materialId: 1,
  purpose: 'exam_prep',
  status: 'ready',
  reused: false,
  stale: false,
  staleReason: null,
  generatedBy: { provider: 'gpt', model: '예시' },
  promptVersion: 'summary-v1',
  createdAt: '2026-10-21T09:10:00',
  verification: {
    status: 'partial',
    verified: 5,
    partial: 1,
    failed: 1,
    insufficient: 0,
    supplement: 2,
  },
  sourceScope: ['p. 3', 'p. 4', 'p. 5'],
  sourceTruncated: false,
  content: {
    overview: {
      name: null,
      text: '빛의 삼원색과 보색, 무채색을 차례로 정리하고 물감·잉크와 비교한 필기예요.',
      basis: 'material',
      quote: '화면은 빨강·초록·파랑 빛을 섞어 색을 만든다',
      location: 'p. 3',
      check: 'verified',
    },
    concepts: [
      {
        name: '빛의 삼원색',
        text: '빨강·초록·파랑 빛은 섞을수록 밝아지고, 셋을 다 섞으면 흰색이 돼요.',
        basis: 'material',
        quote: '빨강·초록·파랑. 섞을수록 밝아짐, 다 섞으면 흰색',
        location: 'p. 3',
        check: 'verified',
      },
      {
        name: '보색',
        text: '색 동그라미에서 마주 보는 두 색이에요. 나란히 두면 서로 더 또렷해 보여요.',
        basis: 'material',
        quote: '색 동그라미에서 마주 보는 색',
        location: 'p. 4',
        check: 'verified',
      },
      {
        name: '무채색',
        text: '흰색·회색·검정처럼 색기가 없고 밝기만 다른 색이에요.',
        basis: 'material',
        quote: '흰색·회색·검정처럼 색기가 없는 색',
        location: 'p. 4',
        check: 'verified',
      },
    ],
    principles: [
      {
        name: null,
        text: '빛과 물감은 섞을 때 밝기가 바뀌는 방향이 서로 반대예요.',
        basis: 'material',
        // 일부 일치는 AI가 쓴 문장이라 서버가 인용을 돌려주지 않는다(위치만)
        quote: null,
        location: 'p. 5',
        check: 'partial',
      },
    ],
    relations: [
      {
        name: null,
        text: '빛에서 보색은 빛의 삼원색 하나와, 나머지 두 빛을 섞은 색이 짝을 이뤄요(빨강↔청록, 초록↔자홍, 파랑↔노랑).',
        basis: 'supplement',
        quote: null,
        location: null,
        check: null,
      },
    ],
    examples: [
      {
        name: null,
        text: '빨강 손전등과 초록 손전등을 한곳에 비추면 노랗게 밝아지는 것(빛), 물감을 여러 색 섞으면 점점 어두워지는 것(물감)으로 떠올릴 수 있어요.',
        basis: 'supplement',
        quote: null,
        location: null,
        check: null,
      },
    ],
    confusions: [
      {
        name: null,
        text: '물감과 잉크는 청록·자홍·노랑을 섞고, 섞을수록 어두워져요. 빨강 빛과 초록 빛을 섞으면 갈색이 아니라 노랑이에요.',
        basis: 'material',
        quote: '청록·자홍·노랑. 섞을수록 어두워짐',
        location: 'p. 5',
        check: 'verified',
      },
      {
        name: null,
        text: '빛의 삼원색을 모두 섞으면 검정이 돼요.',
        basis: 'material',
        quote: null,
        location: null,
        check: 'failed',
      },
    ],
    keyPoints: [],
    selfCheck: [
      {
        question: '빛을 섞을 때와 물감을 섞을 때는 무엇이 다른가요?',
        hint: '하나는 섞을수록 밝아지고, 하나는 섞을수록 어두워져요.',
      },
    ],
  },
  sources: [
    { location: 'p. 3', count: 2 },
    { location: 'p. 4', count: 2 },
    { location: 'p. 5', count: 2 },
  ],
  // 필기에 적힌 스터디장 연락처를 가리고 보낸 예
  maskedPersonalInfo: [{ location: 'p. 5', kind: '이메일', count: 1 }],
};

const none = (materialId: number, purpose: StudySummaryPurpose) =>
  ({
    materialId,
    purpose,
    status: 'none',
    reused: false,
    stale: false,
    staleReason: null,
    generatedBy: null,
    promptVersion: null,
    createdAt: null,
    verification: null,
    sourceScope: [],
    sourceTruncated: false,
    content: null,
    sources: [],
    maskedPersonalInfo: [],
  }) satisfies StudySummary;

export function mockGetStudySummary(
  materialId: number,
  purpose: StudySummaryPurpose,
): Promise<StudySummary> {
  return mockDelay(
    materialId === SAMPLE.materialId && purpose === SAMPLE.purpose
      ? SAMPLE
      : none(materialId, purpose),
  );
}

// 목업은 AI를 부르지 않는다. 예시 요약이 있으면 재사용처럼 돌려주고, 없으면 서버 기본값(본문 전송 꺼짐)처럼 거절한다
export function mockGenerateStudySummary(
  materialId: number,
  input: StudySummaryInput,
): Promise<StudySummary> {
  if (
    materialId === SAMPLE.materialId &&
    input.purpose === SAMPLE.purpose &&
    !input.regenerate
  ) {
    return mockDelay({ ...SAMPLE, reused: true });
  }
  return Promise.reject(
    new ApiError(
      '체험 모드에서는 AI를 쓰지 않아 요약을 새로 만들지 않아요.',
      403,
    ),
  );
}
