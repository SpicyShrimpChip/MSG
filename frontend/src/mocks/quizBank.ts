import type { BloomLevel, QuestionType } from '@/types';

// 체험 모드 퀴즈의 예시 문제 은행. 실제 서비스에서는 서버가 AI로 문제를 만들고 채점한다.
// 문제·해설·모범 답안은 직접 쓴 예시이고 교재·시험 문제 원문이 아니다.
// 개념 id·이름은 자료 목업(mocks/materials.ts)과 과목 키워드(mocks/courses.ts)에 맞춘다
// (자료에 없는 키워드 개념은 영문 id를 새로 정했다)

// 서술형 평가 기준. groups의 묶음마다 낱말 하나라도 답에 있으면 그 묶음을 채운 것으로 센다
// (모두 채우면 충족, 일부만 채우면 부분 충족). AI 판단이 아니라 코드로 매기는 예시 채점이다
export interface BankRubric {
  criterion: string;
  points: number;
  groups: string[][];
}

export interface BankQuestion {
  type: QuestionType;
  text: string;
  // 객관식만
  choices?: string[];
  answerIndex?: number;
  // 주관식만: 띄어쓰기·문장부호를 빼고 같으면 맞힘
  acceptedAnswers?: string[];
  // 서술형만
  rubric?: BankRubric[];
  modelAnswer?: string;
  explanation: string;
  bloomLevel: BloomLevel;
}

export interface BankConcept {
  conceptId: string;
  name: string;
  questions: BankQuestion[];
}

export interface BankSubject {
  subject: string;
  concepts: BankConcept[];
}

// 예시 과목 id(mocks/courses.ts) → 개념별 문제. 개념마다 객관식 2, 주관식 1, 서술형 1
export const QUIZ_BANK: Record<number, BankSubject> = {
  1: {
    subject: '색채학 기초',
    concepts: [
      {
        conceptId: 'light-primaries',
        name: '빛의 삼원색',
        questions: [
          {
            type: 'multiple_choice',
            text: '화면에서 빨강 빛과 초록 빛만 켜서 한곳에 겹쳤어요. 겹친 곳은 무슨 색으로 보일까요?',
            choices: ['갈색', '노랑', '보라', '검정'],
            answerIndex: 1,
            explanation:
              '빛은 섞을수록 밝아져서 빨강과 초록 빛을 섞으면 노랑이 돼요. 섞을수록 어두워지는 건 물감이에요.',
            bloomLevel: 'apply',
          },
          {
            type: 'multiple_choice',
            text: '텔레비전·휴대폰 화면이 색을 만들 때 섞는 빛의 삼원색은 무엇일까요?',
            choices: [
              '빨강·초록·파랑',
              '청록·자홍·노랑',
              '빨강·노랑·파랑',
              '흰색·회색·검정',
            ],
            answerIndex: 0,
            explanation:
              '화면은 빨강·초록·파랑 빛을 섞어 색을 만들어요. 청록·자홍·노랑은 물감·인쇄 잉크의 색의 삼원색, 흰색·회색·검정은 무채색이에요.',
            bloomLevel: 'remember',
          },
          {
            type: 'short_answer',
            text: '빨강·초록·파랑 빛을 모두 한곳에 섞으면 무슨 색이 될까요?',
            acceptedAnswers: ['흰색', '하양', '하얀색', '흰빛'],
            explanation:
              '빛은 섞을수록 밝아져서 셋을 다 섞으면 흰색이 돼요. 섞을수록 어두워지는 물감과는 반대예요.',
            bloomLevel: 'remember',
          },
          {
            type: 'essay',
            text: '빨강 빛과 초록 빛을 섞으면 왜 갈색이 아니라 노랑이 되는지 설명해 보세요.',
            rubric: [
              {
                criterion: '빛은 섞을수록 밝아진다는 점',
                points: 2,
                groups: [['밝아', '밝게', '밝은']],
              },
              {
                criterion: '노랑이 된다는 점과 물감을 섞을 때와의 차이',
                points: 2,
                groups: [
                  ['노랑', '노란'],
                  ['물감', '잉크'],
                ],
              },
            ],
            modelAnswer:
              '빛은 섞을수록 밝아진다. 그래서 빨강 빛과 초록 빛을 섞으면 더 밝은 노랑이 된다. 갈색을 떠올린 것은 섞을수록 어두워지는 물감처럼 생각했기 때문이다.',
            explanation:
              '빛은 밝아지고 물감은 어두워진다는 차이를 먼저 쓰고, 그래서 노랑이 된다고 이으면 돼요.',
            bloomLevel: 'understand',
          },
        ],
      },
      {
        conceptId: 'color-primaries',
        name: '색의 삼원색',
        questions: [
          {
            type: 'multiple_choice',
            text: '인쇄에 쓰는 잉크 세 가지(색의 삼원색)가 아닌 것은 무엇일까요?',
            choices: ['청록', '자홍', '노랑', '초록'],
            answerIndex: 3,
            explanation:
              '물감·인쇄 잉크의 기본 세 색은 청록(시안)·자홍(마젠타)·노랑이에요. 초록은 빛의 삼원색(빨강·초록·파랑)에 들어요.',
            bloomLevel: 'remember',
          },
          {
            type: 'multiple_choice',
            text: '프린터에 청록·자홍·노랑 잉크 말고 검정 잉크가 따로 있는 이유는 무엇일까요?',
            choices: [
              '세 잉크를 섞어도 진한 검정이 잘 안 나와서',
              '세 잉크를 섞으면 흰색이 돼서',
              '잉크는 섞을수록 밝아져서',
              '검정은 보색이 없어서',
            ],
            answerIndex: 0,
            explanation:
              '잉크는 섞을수록 어두워지지만, 세 가지를 섞어도 진한 검정이 잘 나오지 않아요. 그래서 인쇄에는 검정 잉크를 따로 써요. 섞어서 흰색이 되는 건 빛이에요.',
            bloomLevel: 'understand',
          },
          {
            type: 'short_answer',
            text: '물감이나 인쇄 잉크처럼 섞을수록 어두워지는 색의 기본 세 색(청록·자홍·노랑)을 무엇이라고 할까요?',
            acceptedAnswers: ['색의 삼원색', '물감의 삼원색'],
            explanation:
              '청록(시안)·자홍(마젠타)·노랑을 색의 삼원색이라고 해요. 빨강·초록·파랑은 빛의 삼원색이에요.',
            bloomLevel: 'remember',
          },
          {
            type: 'essay',
            text: '빛의 삼원색과 색의 삼원색을 섞을 때 어떻게 다른지 비교해 설명해 보세요.',
            rubric: [
              {
                criterion:
                  '빛의 삼원색(빨강·초록·파랑)은 섞을수록 밝아진다는 점',
                points: 2,
                groups: [
                  ['빨강', '초록', '파랑', '빛'],
                  ['밝아', '밝게', '흰색'],
                ],
              },
              {
                criterion:
                  '색의 삼원색(청록·자홍·노랑)은 섞을수록 어두워진다는 점',
                points: 2,
                groups: [
                  ['청록', '자홍', '물감', '잉크'],
                  ['어두워', '어둡게', '검정'],
                ],
              },
            ],
            modelAnswer:
              '빛의 삼원색인 빨강·초록·파랑은 섞을수록 밝아져서 셋을 다 섞으면 흰색이 된다. 색의 삼원색인 청록·자홍·노랑은 물감·잉크의 기본 색으로, 섞을수록 어두워진다. 다만 세 잉크를 섞어도 진한 검정이 잘 안 나와 인쇄에서는 검정 잉크를 따로 쓴다.',
            explanation:
              '섞는 것(빛 / 물감·잉크), 기본 세 색, 섞을수록 밝아지는지 어두워지는지를 나란히 쓰면 돼요.',
            bloomLevel: 'analyze',
          },
        ],
      },
      {
        conceptId: 'complementary',
        name: '보색',
        questions: [
          {
            type: 'multiple_choice',
            text: '보색에 대한 설명으로 알맞은 것은 무엇일까요?',
            choices: [
              '색 동그라미에서 마주 보는 두 색',
              '섞을수록 밝아지는 세 가지 빛',
              '색기가 없고 밝기만 다른 색',
              '조명의 색을 숫자로 나타낸 것',
            ],
            answerIndex: 0,
            explanation:
              '보색은 색 동그라미에서 마주 보는 두 색이고, 나란히 두면 서로 더 또렷해 보여요. 섞을수록 밝아지는 세 빛은 빛의 삼원색, 색기가 없는 색은 무채색, 조명 색을 숫자로 나타낸 건 색온도예요.',
            bloomLevel: 'understand',
          },
          {
            type: 'multiple_choice',
            text: '빛을 기준으로 색 동그라미에서 빨강과 마주 보는 색(보색)은 무엇일까요?',
            choices: ['청록', '노랑', '자홍', '초록'],
            answerIndex: 0,
            explanation:
              '빛에서 빨강의 보색은 청록이에요. 초록의 보색은 자홍, 파랑의 보색은 노랑이에요.',
            bloomLevel: 'remember',
          },
          {
            type: 'short_answer',
            text: '색 동그라미에서 서로 마주 보는 두 색을 무엇이라고 할까요?',
            acceptedAnswers: ['보색'],
            explanation:
              '마주 보는 두 색을 보색이라고 해요. 나란히 두면 서로 더 또렷해 보여요.',
            bloomLevel: 'remember',
          },
          {
            type: 'essay',
            text: '빛을 기준으로 빨강·초록·파랑의 보색을 각각 쓰고, 보색끼리 나란히 두면 어떻게 보이는지 설명해 보세요.',
            rubric: [
              {
                criterion:
                  '빛에서 보색 짝(빨강↔청록, 초록↔자홍, 파랑↔노랑)을 바르게 쓴 점',
                points: 2,
                groups: [['청록'], ['자홍'], ['노랑']],
              },
              {
                criterion: '보색끼리 나란히 두면 서로 더 또렷해 보인다는 점',
                points: 2,
                groups: [['또렷', '선명', '눈에 띄']],
              },
            ],
            modelAnswer:
              '빛을 기준으로 빨강의 보색은 청록, 초록의 보색은 자홍, 파랑의 보색은 노랑이다. 보색은 나머지 두 빛을 섞은 색이기도 하다(청록은 초록과 파랑 빛을 섞은 색). 보색끼리 나란히 두면 서로 더 또렷해 보인다.',
            explanation:
              '세 쌍을 먼저 쓰고, 나란히 두면 서로 더 또렷해 보인다는 점을 덧붙이면 돼요.',
            bloomLevel: 'analyze',
          },
        ],
      },
      {
        conceptId: 'color-temperature',
        name: '색온도',
        questions: [
          {
            type: 'multiple_choice',
            text: '조명의 색온도는 무엇을 나타내는 숫자일까요?',
            choices: [
              '조명이 어떤 색빛을 띠는지',
              '조명이 얼마나 뜨거운지',
              '물감을 섞은 횟수',
              '화면에 켜진 빛의 개수',
            ],
            answerIndex: 0,
            explanation:
              '색온도는 조명의 색을 숫자(K)로 나타낸 거예요. 숫자가 낮으면 주황빛, 높으면 푸른빛이에요. 따뜻한 색이라는 이름과 숫자는 반대로 가요.',
            bloomLevel: 'remember',
          },
          {
            type: 'multiple_choice',
            text: '조명의 색온도 숫자가 클수록 빛은 어떻게 보일까요?',
            choices: ['더 푸른빛', '더 주황빛', '더 어두운 빛', '색이 없는 빛'],
            answerIndex: 0,
            explanation:
              '색온도 숫자(K)가 높을수록 푸른빛, 낮을수록 주황빛이에요. 따뜻한 색이라는 이름과 숫자는 반대로 가요.',
            bloomLevel: 'understand',
          },
          {
            type: 'short_answer',
            text: '조명이 주황빛인지 푸른빛인지를 숫자(K)로 나타낸 것을 무엇이라고 할까요?',
            acceptedAnswers: ['색온도'],
            explanation:
              '조명의 색을 숫자(K)로 나타낸 색온도예요. 숫자가 낮으면 주황빛, 높으면 푸른빛이에요. 따뜻한 색이라는 이름과 숫자는 반대로 가요.',
            bloomLevel: 'remember',
          },
          {
            type: 'essay',
            text: '색온도 숫자가 낮은 조명과 높은 조명은 각각 어떤 빛으로 보이는지 설명해 보세요.',
            rubric: [
              {
                criterion: '색온도가 조명의 색을 숫자로 나타낸 것임을 설명',
                points: 2,
                groups: [
                  ['조명', '빛'],
                  ['숫자', 'K', '켈빈'],
                ],
              },
              {
                criterion: '숫자가 낮으면 주황빛, 높으면 푸른빛이라는 점',
                points: 2,
                groups: [['주황'], ['푸른', '파란', '푸르']],
              },
            ],
            modelAnswer:
              '색온도는 조명의 색을 숫자(K)로 나타낸 것이다. 숫자가 낮은 조명은 주황빛으로 따뜻한 느낌이 들고, 숫자가 높은 조명은 푸른빛으로 보인다.',
            explanation:
              '색온도가 무엇인지 먼저 쓰고, 낮으면 주황빛·높으면 푸른빛으로 나눠 쓰면 돼요. 따뜻한 색이라는 이름과 숫자는 반대로 가요.',
            bloomLevel: 'understand',
          },
        ],
      },
      {
        conceptId: 'achromatic',
        name: '무채색',
        questions: [
          {
            type: 'multiple_choice',
            text: '다음 중 무채색이 아닌 것은 무엇일까요?',
            choices: ['흰색', '회색', '검정', '노랑'],
            answerIndex: 3,
            explanation:
              '무채색은 흰색·회색·검정처럼 색기가 없고 밝기만 다른 색이에요. 노랑은 색기가 있는 색이에요.',
            bloomLevel: 'remember',
          },
          {
            type: 'multiple_choice',
            text: '흰색·회색·검정을 서로 구별하게 해 주는 것은 무엇일까요?',
            choices: ['밝기', '색기의 종류', '색온도 숫자', '보색 짝'],
            answerIndex: 0,
            explanation:
              '흰색·회색·검정은 모두 색기가 없는 무채색이라 밝기만 달라요.',
            bloomLevel: 'understand',
          },
          {
            type: 'short_answer',
            text: '흰색·회색·검정처럼 색기가 없고 밝기만 다른 색을 무엇이라고 할까요?',
            acceptedAnswers: ['무채색'],
            explanation:
              '색기가 없는 색을 무채색이라고 해요. 흰색·회색·검정은 밝기만 달라요.',
            bloomLevel: 'remember',
          },
          {
            type: 'essay',
            text: '무채색이 무엇인지 쓰고, 예를 들어 설명해 보세요.',
            rubric: [
              {
                criterion: '색기가 없는 색이라는 점',
                points: 2,
                groups: [['색기', '색이 없']],
              },
              {
                criterion: '흰색·회색·검정처럼 밝기만 다르다는 점과 예',
                points: 2,
                groups: [
                  ['흰', '회색', '검정'],
                  ['밝기', '밝고', '어둡'],
                ],
              },
            ],
            modelAnswer:
              '무채색은 색기가 없는 색이다. 흰색·회색·검정이 무채색이고, 이 색들은 밝기만 다르다.',
            explanation:
              '색기가 없다는 뜻을 먼저 쓰고, 흰색·회색·검정이 밝기만 다르다는 예를 덧붙이면 돼요.',
            bloomLevel: 'understand',
          },
        ],
      },
    ],
  },
  2: {
    subject: '한국사',
    concepts: [
      {
        conceptId: 'gongnap',
        name: '공납과 방납',
        questions: [
          {
            type: 'multiple_choice',
            text: '조선 전기의 공납은 무엇을 바치는 세금이었을까요?',
            choices: [
              '지역 특산물',
              '토지에서 거둔 곡식',
              '군대에 가는 대신 내는 베',
              '나라 공사에 나가는 노동',
            ],
            answerIndex: 0,
            explanation:
              '공납은 집집마다 그 지역 특산물을 바치는 세금이에요. 토지 곡식은 전세, 베는 군포(군역), 노동은 요역이에요.',
            bloomLevel: 'remember',
          },
          {
            type: 'multiple_choice',
            text: '방납 때문에 농민의 부담이 커진 까닭으로 알맞은 것은 무엇일까요?',
            choices: [
              '관리·상인이 특산물을 대신 바치고 몇 배의 값을 받아 내서',
              '군포를 1년에 2필씩 걷어서',
              '풍년과 흉년에 따라 세율을 바꿔서',
              '곡식을 빌려주고 높은 이자를 받아서',
            ],
            answerIndex: 0,
            explanation:
              '방납은 특산물을 대신 바쳐 주고 농민에게 비싼 값을 받아 낸 일이에요. 군포는 군역, 곡식 이자는 환곡 이야기예요.',
            bloomLevel: 'understand',
          },
          {
            type: 'short_answer',
            text: '특산물을 대신 바쳐 주고 농민에게 몇 배의 값을 받아 내던 일을 무엇이라고 할까요?',
            acceptedAnswers: ['방납'],
            explanation:
              '특산물을 대신 바치고 비싼 값을 받아 낸 방납이에요. 이 폐단을 줄이려고 대동법이 나왔어요.',
            bloomLevel: 'remember',
          },
          {
            type: 'essay',
            text: '방납이 왜 농민의 부담을 키웠는지 공납과 연결해 설명해 보세요.',
            rubric: [
              {
                criterion: '공납이 특산물을 바치는 세금임을 설명',
                points: 2,
                groups: [['특산물', '토산물', '공물']],
              },
              {
                criterion: '대신 바치고 비싼 값을 받아 낸 방납의 방식 설명',
                points: 2,
                groups: [
                  ['대신', '대납'],
                  ['비싼', '몇 배', '값', '부풀'],
                ],
              },
            ],
            modelAnswer:
              '공납은 집집마다 지역 특산물을 바치는 세금이었다. 그런데 관리나 상인이 특산물을 대신 바쳐 주고 농민에게 원래보다 몇 배의 값을 받아 내는 방납이 퍼지면서 농민이 실제로 내는 부담이 크게 늘었다.',
            explanation:
              '공납(특산물) → 방납(대신 바치고 비싼 값) → 농민 부담 증가의 순서로 정리하면 돼요.',
            bloomLevel: 'understand',
          },
        ],
      },
      {
        conceptId: 'daedong',
        name: '대동법',
        questions: [
          {
            type: 'multiple_choice',
            text: '어느 마을 농민들이 집집마다 꿀을 바치느라 힘들어해요. 꿀 대신 가진 땅 넓이에 맞춰 쌀로 내게 한 제도는 무엇일까요?',
            choices: ['영정법', '대동법', '균역법', '과전법'],
            answerIndex: 1,
            explanation:
              '특산물(공납)을 토지 기준으로 쌀·베·돈으로 내게 한 제도가 대동법이에요. 영정법은 토지 세금(전세), 균역법은 군포를 고쳤어요.',
            bloomLevel: 'apply',
          },
          {
            type: 'multiple_choice',
            text: '대동법을 시행한 뒤 관청에 필요한 물건을 사서 대던 상인은 누구일까요?',
            choices: ['공인', '보부상', '객주', '만상'],
            answerIndex: 0,
            explanation:
              '대동법으로 거둔 쌀·돈으로 관청이 물건을 사들이면서 공인이 생겼어요. 상품 화폐 경제가 발달하는 계기가 됐어요.',
            bloomLevel: 'remember',
          },
          {
            type: 'short_answer',
            text: '특산물 대신 토지 결수에 따라 쌀·베·돈으로 내게 한 제도는 무엇일까요?',
            acceptedAnswers: ['대동법'],
            explanation:
              '광해군 때 경기도에서 처음 시행해 숙종 때 거의 전국으로 넓힌 대동법이에요.',
            bloomLevel: 'remember',
          },
          {
            type: 'essay',
            text: '대동법이 땅이 적은 농민의 부담을 줄인 까닭을 설명해 보세요.',
            rubric: [
              {
                criterion: '거두는 기준이 집에서 토지로 바뀐 점',
                points: 2,
                groups: [['토지', '땅', '결수']],
              },
              {
                criterion: '특산물 대신 쌀·베·돈으로 내게 된 점',
                points: 2,
                groups: [
                  ['특산물', '공납'],
                  ['쌀', '베', '돈', '동전', '포'],
                ],
              },
            ],
            modelAnswer:
              '대동법은 집집마다 특산물을 바치던 공납을 가진 토지의 넓이(결수)에 따라 쌀·베·돈으로 내게 바꿨다. 그래서 땅이 많은 사람이 더 많이 내고, 땅이 적거나 없는 농민은 부담이 줄었다.',
            explanation:
              '무엇이 바뀌었는지(집 기준 → 토지 기준, 특산물 → 쌀)를 짚으면 돼요.',
            bloomLevel: 'understand',
          },
        ],
      },
      {
        conceptId: 'yeongjeong',
        name: '영정법',
        questions: [
          {
            type: 'multiple_choice',
            text: '영정법에 대한 설명으로 옳은 것은 무엇일까요?',
            choices: [
              '풍년이면 세금을 더 걷었다',
              '풍흉과 상관없이 토지 1결당 쌀 4~6두로 고정했다',
              '특산물을 쌀로 바꿔 내게 했다',
              '군포를 1필로 줄였다',
            ],
            answerIndex: 1,
            explanation:
              '영정법은 풍년·흉년과 상관없이 토지 세금(전세)을 고정했어요. 특산물은 대동법, 군포는 균역법이에요.',
            bloomLevel: 'remember',
          },
          {
            type: 'multiple_choice',
            text: '영정법으로 세율이 낮아졌는데도 농민 부담이 크게 줄지 않은 이유는 무엇일까요?',
            choices: [
              '같은 세금을 두 번 걷어서',
              '여러 가지 부가세가 함께 붙어서',
              '군포가 2필로 늘어서',
              '공납이 모두 없어져서',
            ],
            answerIndex: 1,
            explanation:
              '운반비·수수료 같은 부가세가 함께 붙어 실제로 내는 양은 별로 줄지 않았어요.',
            bloomLevel: 'understand',
          },
          {
            type: 'short_answer',
            text: '풍흉과 관계없이 토지 1결당 쌀 4~6두로 전세를 고정한 법은 무엇일까요?',
            acceptedAnswers: ['영정법'],
            explanation: '인조 때 시행한 영정법이에요.',
            bloomLevel: 'remember',
          },
          {
            type: 'essay',
            text: '영정법으로 전세가 낮아졌는데도 농민 부담이 크게 줄지 않은 까닭을 설명해 보세요.',
            rubric: [
              {
                criterion: '전세를 풍흉과 관계없이 고정한 점',
                points: 2,
                groups: [['고정', '4~6', '정해', '풍흉']],
              },
              {
                criterion: '부가세·수수료가 함께 붙은 점',
                points: 2,
                groups: [['부가', '수수료', '운반', '덧붙']],
              },
            ],
            modelAnswer:
              '영정법은 풍흉과 관계없이 전세를 토지 1결당 쌀 4~6두로 고정해 세율을 낮췄다. 하지만 운반비·수수료 같은 여러 부가세가 함께 붙어 농민이 실제로 내는 양은 크게 줄지 않았다.',
            explanation:
              '세율 자체(고정, 낮아짐)와 실제 부담(부가세)을 나눠 쓰면 돼요.',
            bloomLevel: 'analyze',
          },
        ],
      },
      {
        conceptId: 'gyunyeok',
        name: '균역법',
        questions: [
          {
            type: 'multiple_choice',
            text: '균역법이 고친 세금은 무엇일까요?',
            choices: [
              '군포(군역)',
              '특산물(공납)',
              '토지 세금(전세)',
              '곡식 빌려주기(환곡)',
            ],
            answerIndex: 0,
            explanation:
              '균역법은 군대에 가는 대신 내던 군포를 2필에서 1필로 줄였어요. 특산물을 고친 대동법과 헷갈리기 쉬워요.',
            bloomLevel: 'understand',
          },
          {
            type: 'multiple_choice',
            text: '균역법으로 줄어든 군포 수입을 채우려고 토지에 덧붙여 걷은 것은 무엇일까요?',
            choices: ['결작', '공인', '환곡', '방납'],
            answerIndex: 0,
            explanation:
              '토지 1결당 쌀 2두를 더 걷은 결작이에요. 공인은 상인, 환곡은 곡식 빌려주기, 방납은 공납의 폐단이에요.',
            bloomLevel: 'remember',
          },
          {
            type: 'short_answer',
            text: '군포를 1년에 2필에서 1필로 줄인 제도는 무엇일까요?',
            acceptedAnswers: ['균역법'],
            explanation: '영조 때 시행한 균역법이 군포를 반으로 줄였어요.',
            bloomLevel: 'remember',
          },
          {
            type: 'essay',
            text: '대동법과 균역법이 각각 어떤 세금을 어떻게 고쳤는지 비교해 설명해 보세요.',
            rubric: [
              {
                criterion: '대동법이 고친 세금(공납) 설명',
                points: 2,
                groups: [
                  ['공납', '특산물'],
                  ['쌀', '토지', '땅'],
                ],
              },
              {
                criterion: '균역법이 고친 세금(군포)과 비교',
                points: 2,
                groups: [
                  ['군포', '군역'],
                  ['1필', '한 필', '줄'],
                ],
              },
            ],
            modelAnswer:
              '대동법은 특산물을 바치던 공납을 토지 기준으로 쌀·베·돈으로 내게 바꿨다. 균역법은 군역 대신 내던 군포를 1년에 2필에서 1필로 줄였다. 둘 다 농민 부담을 줄이려 했지만 고친 세금이 다르다.',
            explanation:
              '대동법은 공납, 균역법은 군포라는 차이를 먼저 쓰고 각각 어떻게 바뀌었는지 덧붙이면 돼요.',
            bloomLevel: 'analyze',
          },
        ],
      },
      {
        conceptId: 'samjeong',
        name: '삼정의 문란',
        questions: [
          {
            type: 'multiple_choice',
            text: '19세기 세도 정치 때 흐트러진 세 가지 세금 행정(삼정)에 들지 않는 것은 무엇일까요?',
            choices: ['전정', '군정', '환곡', '공인'],
            answerIndex: 3,
            explanation:
              '삼정은 전정(토지 세금)·군정(군포)·환곡(곡식 빌려주기)이에요. 공인은 대동법 뒤 관청에 물건을 대던 상인이에요.',
            bloomLevel: 'remember',
          },
          {
            type: 'multiple_choice',
            text: '환곡이 문란해졌을 때의 모습으로 알맞은 것은 무엇일까요?',
            choices: [
              '곡식을 억지로 빌려주고 높은 이자를 받았다',
              '특산물을 쌀로 바꿔 내게 했다',
              '군포를 1필로 줄였다',
              '토지 세금을 1결당 4~6두로 고정했다',
            ],
            answerIndex: 0,
            explanation:
              '본래 어려울 때 곡식을 빌려주던 환곡이 억지로 빌려주고 높은 이자를 받는 수탈 수단이 됐어요.',
            bloomLevel: 'understand',
          },
          {
            type: 'short_answer',
            text: '19세기에 전정·군정·환곡이 흐트러진 일을 무엇이라고 할까요?',
            acceptedAnswers: ['삼정의 문란', '삼정 문란'],
            explanation:
              '세 가지 세금 행정(삼정)이 어지러워졌다는 뜻의 삼정의 문란이에요.',
            bloomLevel: 'remember',
          },
          {
            type: 'essay',
            text: '삼정의 문란이 무엇인지 쓰고, 왜 농민 봉기로 이어졌는지 설명해 보세요.',
            rubric: [
              {
                criterion: '삼정(전정·군정·환곡)을 바르게 쓴 점',
                points: 2,
                groups: [['전정'], ['군정'], ['환곡']],
              },
              {
                criterion: '관리의 수탈로 농민 부담이 커진 점',
                points: 2,
                groups: [['수탈', '부정', '관리', '탐관', '부담']],
              },
            ],
            modelAnswer:
              '삼정의 문란은 19세기 세도 정치 때 전정·군정·환곡이 흐트러진 일이다. 관리들이 세금을 부풀리고 곡식을 억지로 빌려주는 등 수탈이 심해져 농민 부담이 커졌고, 이에 맞선 농민 봉기(예: 1862년 임술 농민 봉기)가 잇따랐다.',
            explanation:
              '삼정 세 가지를 먼저 쓰고, 수탈 → 부담 증가 → 봉기의 흐름으로 이어 쓰면 돼요.',
            bloomLevel: 'understand',
          },
        ],
      },
    ],
  },
};

// 개념 id → 이름 (모든 예시 과목)
export const BANK_CONCEPT_NAMES: Record<string, string> = Object.fromEntries(
  Object.values(QUIZ_BANK).flatMap((subject) =>
    subject.concepts.map((concept) => [concept.conceptId, concept.name]),
  ),
);
