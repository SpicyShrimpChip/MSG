import type {
  ConceptStudyNoteInput,
  Material,
  MaterialConcept,
  MaterialDetail,
  MaterialSummary,
  MaterialUploadInput,
} from '@/types';
import { ApiError } from '@/api/request';
import { mockDelay } from './delay';
import { persisted } from './storage';

// 목업 전용 저장소. 새로고침해도 올린 자료가 남도록 브라우저에 저장한다 (실제 데이터는 서버에 저장)
const STORAGE_KEY = 'msg-mock-materials';

// 시연 과목(한국사 1, 영어 문법 2)에 맞춘 샘플. 요약은 직접 쓴 정리 노트를 가정한 예시이고
// 교재·시험 문제 원문은 넣지 않는다. conceptId는 mocks/quizzes.ts와 같은 값
const SAMPLE: MaterialDetail[] = [
  {
    id: 1,
    courseId: 1,
    title: '대동법과 균역법 정리 노트',
    fileName: '대동법_균역법_정리노트.md',
    createdAt: '2026-10-20T21:10:00',
    status: 'ready',
    quizCount: 1,
    aiSummary:
      '조선 후기에는 백성의 세금 부담을 줄이려는 개혁이 이어졌다. 대동법은 집집마다 특산물을 바치던 공납을 토지 결수에 따라 쌀·베·돈으로 내게 바꿨다. 균역법은 군역 대신 내던 군포를 1년에 2필에서 1필로 줄이고, 모자란 재정은 결작 등으로 채웠다. 19세기 세도 정치 때는 전정·군정·환곡이 흐트러져 삼정의 문란이 나타났다.',
    concepts: [
      {
        conceptId: 'daedong',
        name: '대동법',
        aiDescription:
          '무엇을 무엇으로 바꿨는지(특산물 → 쌀, 집 기준 → 토지 기준)를 중심으로 정리했어요.',
        evidenceLocation: null,
        evidenceQuote: '토지 결수에 따라 쌀·베·돈으로 내게 바꿨다',
        courseKeyword: false,
        studyNote: {
          explanation:
            '대동법은 집집마다 지역 특산물을 바치던 공납을 토지를 기준으로 쌀(또는 베·동전)로 내게 바꾼 제도다. 광해군 때 경기도에서 처음 시행되었고, 지역을 넓혀 가다 숙종 때 거의 전국으로 확대되었다. 특산물을 대신 바쳐 주고 비싼 값을 받아 내던 방납의 폐단을 줄였고, 땅이 많은 사람이 더 많이 내게 되어 땅이 없거나 적은 농민의 부담이 줄었다. 헷갈리기 쉬운 점은 대동법이 고친 것은 군포가 아니라 공납이라는 것이다.',
          materialContext:
            '이 노트는 공납의 문제(방납)에서 시작해 대동법을 설명하고, 같은 시기 군역 부담을 줄인 균역법과 비교한다.',
          contextQuote: '집집마다 특산물을 바치던 공납',
          contextLocation: null,
          importance:
            '대동법 뒤로 관청이 필요한 물건을 사들이면서 공인이라는 상인이 생기고 상품 화폐 경제가 발달했다. 조선 후기 경제 변화를 이해하는 출발점이다.',
          example:
            '집집마다 "우리 마을 특산물인 꿀 한 통"을 내던 것을, 가진 논밭 넓이에 맞춰 "쌀 몇 말"로 내게 바꾼 것과 같다.',
          generatedBy: 'gpt',
          createdAt: '2026-10-21T09:00:00',
        },
      },
      {
        conceptId: 'gyunyeok',
        name: '균역법',
        aiDescription:
          '군포를 2필에서 1필로 줄였다는 점에서 공납을 고친 대동법과 다른 개혁이라고 짚었어요.',
        evidenceLocation: null,
        evidenceQuote: '군포를 1년에 2필에서 1필로 줄이고',
        courseKeyword: false,
        studyNote: {
          explanation:
            '균역법은 영조 때 시행된 제도로, 군대에 가는 대신 해마다 내던 군포를 2필에서 1필로 줄였다. 군포가 줄어 모자라게 된 나라 재정은 토지에 덧붙여 걷는 결작, 일부 부유한 양인에게 걷는 선무군관포, 어장·염전·배에 매기는 세금 등으로 채웠다. 대동법이 공납(특산물)을 고친 개혁이라면, 균역법은 군역(군포)을 고친 개혁이라는 점을 구분해야 한다.',
          materialContext:
            '노트에서는 대동법 다음에 "군역 쪽 개혁"이라는 말로 균역법을 소개해, 두 제도가 어떤 세금을 고쳤는지 비교하도록 정리되어 있다.',
          contextQuote: '모자란 재정은 결작 등으로 채웠다',
          contextLocation: null,
          importance:
            '조선 후기 세금은 전세(토지)·공납(특산물)·군역(군포) 세 갈래로 나뉜다. 균역법은 그중 군역 개혁이라, 세 갈래를 구분해야 영정법·대동법과 헷갈리지 않는다.',
          example:
            '해마다 옷감 두 필을 내던 사람이 한 필만 내면 되도록 반으로 줄여 준 것이다. 대신 줄어든 만큼은 땅 주인 등 다른 곳에서 나눠 걷었다.',
          generatedBy: 'gpt',
          createdAt: '2026-10-21T09:00:00',
        },
      },
      {
        conceptId: 'samjeong',
        name: '삼정의 문란',
        aiDescription:
          '세도 정치 때 세 가지 세금 행정이 흐트러졌다는 흐름만 짧게 있어요.',
        evidenceLocation: null,
        evidenceQuote: '전정·군정·환곡이 흐트러져 삼정의 문란이 나타났다',
        courseKeyword: false,
        studyNote: null,
      },
    ],
  },
  {
    id: 2,
    courseId: 1,
    title: '영정법 연습문제 풀이',
    fileName: '영정법_연습문제_풀이.pdf',
    createdAt: '2026-10-18T19:40:00',
    status: 'ready',
    quizCount: 1,
    aiSummary:
      '영정법은 인조 때 시행된 전세 제도로, 그해 풍년인지 흉년인지와 상관없이 토지 1결당 쌀 4~6두로 전세를 고정했다. 세율은 낮아졌지만 여러 가지 부가세가 붙어 농민의 실제 부담은 크게 줄지 않았다. 대동법·균역법과 함께 조선 후기 수취 체제 개편으로 묶어 정리한다.',
    concepts: [
      {
        conceptId: 'yeongjeong',
        name: '영정법',
        aiDescription:
          '풍년·흉년과 상관없이 전세를 고정했다는 성질을 문제 풀이로 짚었어요.',
        evidenceLocation: null,
        evidenceQuote: '토지 1결당 쌀 4~6두로 전세를 고정했다',
        courseKeyword: false,
        studyNote: {
          explanation:
            '영정법은 땅에 매기는 세금(전세)을 그해 농사가 잘되었는지와 상관없이 토지 1결당 쌀 4~6두로 정한 제도다. 그 전에는 풍흉에 따라 세금을 아홉 등급으로 나눠 걷는 연분 9등법이 있었지만, 실제로는 가장 낮은 등급으로 걷는 일이 많아 이를 법으로 고정했다. 세율 자체는 낮아졌지만 운반비·수수료 같은 부가세가 함께 붙어 농민 부담은 크게 줄지 않았다. 또 남의 땅을 빌려 농사짓는 농민에게는 별 도움이 되지 않았다.',
          materialContext:
            '이 풀이 노트는 영정법을 연분 9등법과 비교하는 문제에서 시작해, 세율이 낮아졌는데도 농민 부담이 줄지 않은 이유를 묻는 문제로 이어진다.',
          contextQuote: '농민의 실제 부담은 크게 줄지 않았다',
          contextLocation: null,
          importance:
            '영정법(전세), 대동법(공납), 균역법(군역)은 조선 후기 세금 세 갈래를 각각 고친 개혁이다. 셋을 짝지어 기억하면 자주 나오는 제도 구분 문제를 풀기 쉽다.',
          example:
            '풍년이든 흉년이든 "논 한 단위당 쌀 4말"처럼 정해 두는 정액제다. 낼 양을 미리 알 수 있게 되었지만, 수수료가 줄줄이 붙어 실제로 내는 양은 별로 줄지 않았다.',
          generatedBy: 'claude',
          createdAt: '2026-10-19T09:00:00',
        },
      },
    ],
  },
  {
    id: 3,
    courseId: 2,
    title: '현재완료 정리 노트',
    fileName: '현재완료_정리노트.txt',
    createdAt: '2026-10-21T10:05:00',
    status: 'ready',
    quizCount: 1,
    aiSummary:
      '현재완료(have/has + 과거분사)는 과거에 일어난 일이 지금과 이어져 있을 때 쓴다. 경험, 계속, 완료, 결과의 네 가지 쓰임이 있다. yesterday, last year처럼 과거의 한 시점을 콕 집는 말과는 함께 쓰지 않고, 그럴 때는 과거형을 쓴다.',
    concepts: [
      {
        conceptId: 'present-perfect',
        name: '현재완료',
        aiDescription:
          '과거형과 다른 점(지금과 이어져 있는지)을 중심으로 정리했어요. 과거완료와 비교는 아직 없어요.',
        evidenceLocation: null,
        evidenceQuote: '과거의 한 시점을 콕 집는 말과는 함께 쓰지 않고',
        courseKeyword: false,
        studyNote: {
          explanation:
            '현재완료는 have(has) 뒤에 과거분사를 붙인 형태로, 과거에 시작되거나 일어난 일이 지금까지 이어지거나 지금에 영향을 줄 때 쓴다. 쓰임은 경험(I have been to Jeju.), 계속(I have lived here for five years.), 완료(I have just finished my homework.), 결과(I have lost my key.)로 나눈다. 과거형은 지나간 한 시점의 일만 말하고 지금과의 관계는 말하지 않는다. 그래서 yesterday, last week, in 2020처럼 지나간 시점을 정확히 가리키는 말이 있으면 현재완료가 아니라 과거형을 써야 한다.',
          materialContext:
            '노트는 현재완료의 네 가지 쓰임을 예문으로 먼저 정리하고, 과거형과 헷갈리는 문장을 고쳐 보는 부분으로 이어진다.',
          contextQuote: '경험, 계속, 완료, 결과의 네 가지 쓰임이 있다',
          contextLocation: null,
          importance:
            '과거완료(had + 과거분사)와 현재완료 진행형은 모두 현재완료의 "기준 시점까지 이어진다"는 생각을 바탕으로 한다. 현재완료를 이해해야 시제 전체가 자연스럽게 연결된다.',
          example:
            '"I lost my key."는 열쇠를 잃어버린 과거 사실만 말한다. "I have lost my key."는 잃어버려서 지금도 열쇠가 없다는 뜻까지 담는다.',
          generatedBy: 'gpt',
          createdAt: '2026-10-22T09:00:00',
        },
      },
    ],
  },
];

// 예전에 저장된 목업 자료에는 개념 설명(studyNote, 11/5 추가)이 없다. 같은 예시 자료면 예시 설명을 채우고, 나머지는 null로 맞춘다
function withStudyNotes(materials: MaterialDetail[]): MaterialDetail[] {
  return materials.map((material) => {
    const sample = SAMPLE.find((item) => item.id === material.id);
    return {
      ...material,
      concepts: (material.concepts ?? []).map((concept) => ({
        ...concept,
        studyNote:
          concept.studyNote ??
          sample?.concepts.find((item) => item.conceptId === concept.conceptId)
            ?.studyNote ??
          null,
      })),
    };
  });
}

// 처음 쓸 때 읽는다 (VITE_USE_MOCK=false면 앱 시작 때 저장소를 건드리지 않음)
const store = persisted<MaterialDetail[]>(STORAGE_KEY, {
  initial: () => SAMPLE,
  revive: withStudyNotes,
});
const getAll = () => store.get();
const setAll = (next: MaterialDetail[]) => store.set(next);

// 목록에는 요약·개념 본문을 싣지 않는다
const toSummary = (material: MaterialDetail): MaterialSummary => ({
  id: material.id,
  courseId: material.courseId,
  title: material.title,
  fileName: material.fileName,
  createdAt: material.createdAt,
  status: material.status,
  quizCount: material.quizCount,
});

// 최신 자료가 위로
export function mockGetMaterials(): Promise<MaterialSummary[]> {
  const list = [...getAll()]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(toSummary);
  return mockDelay(list);
}

export function mockGetMaterial(id: number): Promise<MaterialDetail> {
  const material = getAll().find((item) => item.id === id);
  if (!material) {
    return Promise.reject(new ApiError('자료를 찾을 수 없어요.', 404));
  }
  return mockDelay(material);
}

// 요청 키 → 올린 자료 id (서버의 material.request_key처럼 같은 키면 새로 만들지 않는다. 새로 고치면 잊는다)
const mockUploadKeys = new Map<string, number>();

// 목업은 파일 내용을 읽지 않는다. 서버처럼 올린 자료는 AI 분석 전(uploaded) 상태로 남는다
export function mockUploadMaterial(
  input: MaterialUploadInput,
): Promise<Material> {
  const materials = getAll();
  const existing = materials.find(
    (item) => item.id === mockUploadKeys.get(input.requestKey),
  );
  if (existing) {
    return mockDelay(
      { id: existing.id, courseId: existing.courseId, title: existing.title },
      800,
    );
  }
  const material: MaterialDetail = {
    id: Math.max(0, ...materials.map((item) => item.id)) + 1,
    courseId: input.courseId,
    title: input.title,
    fileName: input.file.name,
    createdAt: new Date().toISOString(),
    status: 'uploaded',
    quizCount: 0,
    aiSummary: null,
    concepts: [],
  };
  setAll([...materials, material]);
  mockUploadKeys.set(input.requestKey, material.id);
  return mockDelay(
    { id: material.id, courseId: material.courseId, title: material.title },
    800,
  );
}

// 과목을 지우면 그 과목의 자료도 함께 지운다 (서버와 같은 규칙, mockDeleteCourse가 부른다)
export function removeMockMaterialsOfCourse(courseId: number) {
  setAll(getAll().filter((item) => item.courseId !== courseId));
}

export function mockDeleteMaterial(id: number): Promise<void> {
  setAll(getAll().filter((item) => item.id !== id));
  return mockDelay(undefined);
}

export function mockGetMaterialConcepts(id: number) {
  return mockGetMaterial(id).then((material) => material.concepts);
}

// 검색·커리큘럼 목업이 읽는 지금 목업 자료 전체 (요약·개념 포함)
export function mockMaterialsSnapshot(): MaterialDetail[] {
  return getAll();
}

// 목업은 AI를 부르지 않는다. 예시 자료에는 미리 쓴 예시 설명이 있고, 없는 개념은 서버 기본값(본문 전송 꺼짐)처럼 거절한다
export function mockCreateConceptStudyNote(
  id: number,
  input: ConceptStudyNoteInput,
): Promise<MaterialConcept> {
  const concept = getAll()
    .find((item) => item.id === id)
    ?.concepts.find((item) => item.conceptId === input.conceptId);
  if (concept?.studyNote) return mockDelay(concept);
  return Promise.reject(
    new ApiError(
      '체험 모드에서는 AI를 쓰지 않아 개념 설명을 새로 만들지 않아요.',
      403,
    ),
  );
}

// 목업은 AI를 부르지 않는다. 가짜 개념을 만들지 않고 서버 기본값(본문 전송 꺼짐)처럼 거절한다
export function mockExtractMaterialConcepts(id: number): Promise<never> {
  void id;
  return Promise.reject(
    new ApiError(
      '체험 모드에서는 AI를 쓰지 않아 핵심 개념을 새로 뽑지 않아요.',
      403,
    ),
  );
}
