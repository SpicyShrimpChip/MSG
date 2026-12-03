import type {
  StudySummary,
  StudySummaryInput,
  StudySummaryPurpose,
} from '@/types';
import { ApiError } from '@/api/request';
import { mockDelay } from './delay';

// 체험 모드 예시 요약 (자료 1 "대동법과 균역법 정리 노트", 시험 대비). 직접 쓴 예시이고 실제 AI가 만든 결과가 아니다.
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
  sourceScope: ['문단 1', '문단 2', '문단 3'],
  sourceTruncated: false,
  content: {
    overview: {
      name: null,
      text: '대동법과 균역법, 삼정의 문란을 차례로 정리한 노트예요.',
      basis: 'material',
      quote: '조선 후기에는 백성의 세금 부담을 줄이려는 개혁이 이어졌다',
      location: '문단 1',
      check: 'verified',
    },
    concepts: [
      {
        name: '대동법',
        text: '집집마다 바치던 특산물(공납)을 토지 기준으로 쌀·베·돈으로 내게 바꿨다.',
        basis: 'material',
        quote: '토지 결수에 따라 쌀·베·돈으로 내게 바꿨다',
        location: '문단 1',
        check: 'verified',
      },
      {
        name: '균역법',
        text: '군역 대신 내던 군포를 2필에서 1필로 줄이고, 모자란 재정은 결작 등으로 채웠다.',
        basis: 'material',
        quote: '군포를 1년에 2필에서 1필로 줄이고',
        location: '문단 2',
        check: 'verified',
      },
      {
        name: '삼정의 문란',
        text: '19세기 세도 정치 때 전정·군정·환곡이 흐트러졌다.',
        basis: 'material',
        quote: '전정·군정·환곡이 흐트러져',
        location: '문단 3',
        check: 'verified',
      },
    ],
    principles: [
      {
        name: null,
        text: '두 개혁 모두 백성의 세금 부담을 줄이려 했지만, 고친 세금은 서로 다르다.',
        basis: 'material',
        // 일부 일치는 AI가 쓴 문장이라 서버가 인용을 돌려주지 않는다(위치만)
        quote: null,
        location: '문단 2',
        check: 'partial',
      },
    ],
    relations: [
      {
        name: null,
        text: '삼정의 전정·군정·환곡은 각각 토지 세금, 군포, 곡식을 빌려주는 제도를 가리켜 앞의 개혁들과 이어진다.',
        basis: 'supplement',
        quote: null,
        location: null,
        check: null,
      },
    ],
    examples: [
      {
        name: null,
        text: '꿀 한 통 대신 쌀 몇 말을 내는 것(대동법), 옷감 두 필을 한 필로 줄인 것(균역법)으로 떠올릴 수 있다.',
        basis: 'supplement',
        quote: null,
        location: null,
        check: null,
      },
    ],
    confusions: [
      {
        name: null,
        text: '군포를 줄인 것은 대동법이 아니라 균역법이다.',
        basis: 'material',
        quote: '균역법은 군역 대신 내던 군포를',
        location: '문단 2',
        check: 'verified',
      },
      {
        name: null,
        text: '대동법은 영조 때 처음 시행되었다.',
        basis: 'material',
        quote: null,
        location: null,
        check: 'failed',
      },
    ],
    keyPoints: [],
    selfCheck: [
      {
        question: '대동법과 균역법은 각각 어떤 세금을 고친 제도인가요?',
        hint: '하나는 특산물, 하나는 군대와 관련 있어요.',
      },
    ],
  },
  sources: [
    { location: '문단 1', count: 3 },
    { location: '문단 2', count: 2 },
    { location: '문단 3', count: 1 },
  ],
  // 노트에 적힌 스터디장 연락처를 가리고 보낸 예
  maskedPersonalInfo: [{ location: '문단 3', kind: '이메일', count: 1 }],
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
