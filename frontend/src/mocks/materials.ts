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

// 시연 과목(색채학 기초 1, 한국사 2)에 맞춘 샘플. 요약은 직접 쓴 필기·정리 노트를 가정한 예시이고
// 교재·시험 문제 원문은 넣지 않는다. conceptId는 mocks/quizBank.ts와 같은 값.
// 색채학 기초는 대화 분석·커리큘럼까지 이어지는 예시, 한국사는 자료만 올리고 처음 시작하는 과목 예시다
const SAMPLE: MaterialDetail[] = [
  {
    id: 1,
    courseId: 1,
    title: '빛과 색 필기',
    fileName: '빛과_색_필기.pdf',
    createdAt: '2026-10-20T21:10:00',
    status: 'ready',
    quizCount: 1,
    aiSummary:
      '화면은 빨강·초록·파랑 빛을 섞어 색을 만든다. 빛은 섞을수록 밝아져서 빨강과 초록 빛을 섞으면 노랑, 셋을 다 섞으면 흰색이 된다. 색 동그라미에서 마주 보는 두 색은 보색이라 하고, 나란히 두면 서로 더 또렷해 보인다. 흰색·회색·검정처럼 색기가 없는 색은 무채색이라 하고 밝기만 다르다. 물감·인쇄 잉크는 청록·자홍·노랑을 섞고, 빛과 반대로 섞을수록 어두워진다.',
    concepts: [
      {
        conceptId: 'light-primaries',
        name: '빛의 삼원색',
        aiDescription:
          '빛은 섞을수록 밝아진다는 점(물감과 반대)을 중심으로 정리했어요.',
        evidenceLocation: 'p. 3',
        evidenceQuote: '빨강·초록·파랑. 섞을수록 밝아짐, 다 섞으면 흰색',
        courseKeyword: false,
        studyNote: {
          explanation:
            '빛의 삼원색은 빨강·초록·파랑 세 가지 빛이다. 텔레비전·휴대폰 화면은 이 세 빛을 섞어 여러 색을 만든다. 빛은 섞을수록 밝아져서 빨강과 초록 빛을 섞으면 노랑, 초록과 파랑은 청록, 빨강과 파랑은 자홍이 되고, 셋을 다 섞으면 흰색이 된다. 헷갈리기 쉬운 점은 물감처럼 섞을수록 어두워진다고 생각하는 것이다. 빨강과 초록 빛을 섞으면 갈색이 아니라 노랑이다.',
          materialContext:
            '이 필기는 화면 색이 어떻게 만들어지는지에서 시작해 빛의 삼원색을 정리하고, 5쪽에서 물감·잉크의 색의 삼원색과 비교한다.',
          contextQuote: '섞을수록 밝아짐, 다 섞으면 흰색',
          contextLocation: 'p. 3',
          importance:
            '빛의 삼원색을 알아야 보색(빛에서 빨강과 청록처럼 마주 보는 색)과 색의 삼원색(섞을수록 어두워지는 물감·잉크)을 구분할 수 있다. 빛과 색을 이해하는 출발점이다.',
          example:
            '어두운 방에서 빨강 손전등과 초록 손전등을 벽 한곳에 같이 비추면, 겹친 곳이 노랗게 밝아지는 것과 같다.',
          generatedBy: 'gpt',
          createdAt: '2026-10-21T09:00:00',
        },
      },
      {
        conceptId: 'complementary',
        name: '보색',
        aiDescription:
          '빛에서 마주 보는 색 세 쌍(빨강↔청록, 초록↔자홍, 파랑↔노랑)을 짚었어요.',
        evidenceLocation: 'p. 4',
        evidenceQuote: '색 동그라미에서 마주 보는 색',
        courseKeyword: false,
        studyNote: {
          explanation:
            '보색은 색 동그라미에서 서로 마주 보는 두 색이다. 빛을 기준으로 하면 빨강과 청록, 초록과 자홍, 파랑과 노랑이 보색이다. 보색끼리 나란히 두면 서로 더 또렷해 보인다. 빛의 삼원색 하나와, 나머지 두 빛을 섞은 색이 짝을 이룬다고 기억하면 쉽다(예: 빨강의 보색인 청록은 초록과 파랑 빛을 섞은 색).',
          materialContext:
            '필기에서는 빛의 삼원색 바로 다음 쪽에 색 동그라미를 그리고 마주 보는 색끼리 짝지어 두었다.',
          contextQuote: '마주 보는 색',
          contextLocation: 'p. 4',
          importance:
            '보색을 알면 어떤 색을 더 눈에 띄게 하고 싶을 때 옆에 둘 색을 고를 수 있다. 빛의 삼원색과 이어서 기억하면 짝을 외우기 쉽다.',
          example:
            '빨간 글씨를 청록 바탕에 올리면 글씨가 더 또렷해 보이는 것과 같다.',
          generatedBy: 'gpt',
          createdAt: '2026-10-21T09:00:00',
        },
      },
      {
        conceptId: 'achromatic',
        name: '무채색',
        aiDescription: '색기가 없고 밝기만 다른 색이라는 뜻만 짧게 있어요.',
        evidenceLocation: 'p. 4',
        evidenceQuote: '흰색·회색·검정처럼 색기가 없는 색',
        courseKeyword: false,
        studyNote: null,
      },
    ],
  },
  {
    id: 2,
    courseId: 1,
    title: '색의 삼원색 연습문제 풀이',
    fileName: '색의_삼원색_연습문제_풀이.pdf',
    createdAt: '2026-10-18T19:40:00',
    status: 'ready',
    quizCount: 1,
    aiSummary:
      '물감과 인쇄 잉크는 청록(시안)·자홍(마젠타)·노랑 세 가지를 기본으로 섞는다. 빛과 달리 섞을수록 어두워진다. 세 가지를 모두 섞어도 진한 검정이 잘 나오지 않아 인쇄에서는 검정 잉크를 따로 쓴다. 빛의 삼원색과 비교해 정리한다.',
    concepts: [
      {
        conceptId: 'color-primaries',
        name: '색의 삼원색',
        aiDescription:
          '물감·잉크는 섞을수록 어두워진다는 성질을 문제 풀이로 짚었어요.',
        evidenceLocation: null,
        evidenceQuote: '청록(시안)·자홍(마젠타)·노랑 세 가지를 기본으로 섞는다',
        courseKeyword: false,
        studyNote: {
          explanation:
            '색의 삼원색은 물감이나 인쇄 잉크를 섞을 때 기본이 되는 세 색, 청록(시안)·자홍(마젠타)·노랑이다. 물감과 잉크는 섞을수록 어두워진다. 그래서 빛을 섞을 때(섞을수록 밝아짐)와 반대로 생각해야 한다. 세 가지를 모두 섞어도 진한 검정이 잘 나오지 않아 프린터는 검정 잉크를 따로 쓴다. 헷갈리기 쉬운 점은 화면의 빨강·초록·파랑(빛의 삼원색)과 섞는 방향이 반대라는 것이다.',
          materialContext:
            '이 풀이 노트는 물감 두 가지를 섞으면 밝아지는지 어두워지는지 묻는 문제에서 시작해, 프린터에 검정 잉크가 따로 있는 이유를 묻는 문제로 이어진다.',
          contextQuote: '인쇄에서는 검정 잉크를 따로 쓴다',
          contextLocation: null,
          importance:
            '화면(빛)과 물감·인쇄(잉크)는 섞을 때 밝기가 바뀌는 방향이 반대다. 빛의 삼원색과 짝지어 기억하면 "섞으면 무슨 색이 될까" 문제에서 헷갈리지 않는다.',
          example:
            '물감을 여러 색 섞다 보면 점점 어두워지는 것과 같다. 반대로 화면의 빛은 여러 색을 겹칠수록 밝아진다.',
          generatedBy: 'claude',
          createdAt: '2026-10-19T09:00:00',
        },
      },
    ],
  },
  {
    id: 3,
    courseId: 2,
    title: '영정법 연습문제 풀이',
    fileName: '영정법_연습문제_풀이.pdf',
    createdAt: '2026-10-21T10:05:00',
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
          createdAt: '2026-10-22T09:00:00',
        },
      },
    ],
  },
  {
    id: 4,
    courseId: 2,
    title: '대동법과 균역법 정리 노트',
    fileName: '대동법_균역법_정리노트.md',
    createdAt: '2026-10-16T21:10:00',
    status: 'ready',
    quizCount: 0,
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
          createdAt: '2026-10-17T09:00:00',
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
          createdAt: '2026-10-17T09:00:00',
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
