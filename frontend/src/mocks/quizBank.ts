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
  2: {
    subject: '영어 문법',
    concepts: [
      {
        conceptId: 'present-perfect',
        name: '현재완료',
        questions: [
          {
            type: 'multiple_choice',
            text: '다음 중 어법상 옳은 문장은 무엇일까요?',
            choices: [
              'I have seen him yesterday.',
              'I saw him yesterday.',
              'I have see him yesterday.',
              'I seen him yesterday.',
            ],
            answerIndex: 1,
            explanation:
              'yesterday처럼 지나간 시점을 콕 집는 말이 있으면 현재완료가 아니라 과거형을 써요.',
            bloomLevel: 'apply',
          },
          {
            type: 'multiple_choice',
            text: '"I have lived here for five years."의 현재완료는 어떤 쓰임일까요?',
            choices: ['경험', '계속', '완료', '결과'],
            answerIndex: 1,
            explanation:
              '5년 전부터 지금까지 계속 살고 있다는 뜻이라 계속 쓰임이에요. for·since와 자주 함께 써요.',
            bloomLevel: 'understand',
          },
          {
            type: 'short_answer',
            text: '빈칸에 live를 현재완료로 바꿔 쓰세요. "She ___ in Seoul since 2020."',
            acceptedAnswers: ['has lived'],
            explanation:
              '주어가 3인칭 단수(She)라 has + 과거분사(lived)예요. since 2020은 계속 쓰임의 신호예요.',
            bloomLevel: 'apply',
          },
          {
            type: 'essay',
            text: '"I lost my key."와 "I have lost my key."의 뜻 차이를 설명해 보세요.',
            rubric: [
              {
                criterion: '과거형은 과거에 일어난 일만 말한다는 점',
                points: 2,
                groups: [['과거', '그때', '예전']],
              },
              {
                criterion: '현재완료는 지금도 열쇠가 없다는 결과를 담는다는 점',
                points: 2,
                groups: [
                  ['지금', '현재'],
                  ['없', '결과'],
                ],
              },
            ],
            modelAnswer:
              '"I lost my key."는 과거에 열쇠를 잃어버렸다는 사실만 말하고, 지금 찾았는지는 알 수 없다. "I have lost my key."는 잃어버린 결과가 지금까지 이어져 현재도 열쇠가 없다는 뜻이다.',
            explanation:
              '현재완료는 과거의 일이 지금과 이어져 있을 때 써요(결과 쓰임).',
            bloomLevel: 'analyze',
          },
        ],
      },
      {
        conceptId: 'past-perfect',
        name: '과거완료',
        questions: [
          {
            type: 'multiple_choice',
            text: '빈칸에 알맞은 것은 무엇일까요? "When I arrived at the station, the train ___."',
            choices: ['has left', 'had left', 'leaves', 'was leave'],
            answerIndex: 1,
            explanation:
              '내가 도착한 과거 시점보다 기차가 먼저 떠났으니 had + 과거분사(had left)를 써요.',
            bloomLevel: 'apply',
          },
          {
            type: 'multiple_choice',
            text: '과거완료의 형태로 옳은 것은 무엇일까요?',
            choices: [
              'had + 과거분사',
              'have + 과거분사',
              'was + 현재분사',
              'will have + 과거분사',
            ],
            answerIndex: 0,
            explanation:
              '과거완료는 주어와 상관없이 had + 과거분사예요. have + 과거분사는 현재완료예요.',
            bloomLevel: 'remember',
          },
          {
            type: 'short_answer',
            text: '빈칸에 never see를 과거완료로 바꿔 쓰세요. "I ___ snow before I visited Canada."',
            acceptedAnswers: ['had never seen'],
            explanation:
              '캐나다에 간 과거 시점 전까지의 경험이라 had never seen이에요.',
            bloomLevel: 'apply',
          },
          {
            type: 'essay',
            text: '과거완료는 언제 쓰는지 예문을 하나 들어 설명해 보세요.',
            rubric: [
              {
                criterion: '과거의 기준 시점보다 먼저 일어난 일에 쓴다는 점',
                points: 2,
                groups: [['먼저', '이전', '앞서', '전에', '전부터']],
              },
              {
                criterion: 'had + 과거분사 형태의 예문',
                points: 2,
                groups: [['had']],
              },
            ],
            modelAnswer:
              '과거완료는 과거의 어느 시점보다 먼저 일어난 일을 말할 때 쓴다. 예를 들어 "The movie had started when we got there."는 우리가 도착한 과거 시점보다 영화가 먼저 시작했다는 뜻이다.',
            explanation:
              '기준이 되는 과거 시점과 그보다 앞선 일, 두 시점을 함께 보여 주면 돼요.',
            bloomLevel: 'understand',
          },
        ],
      },
      {
        conceptId: 'subjunctive-past',
        name: '가정법 과거',
        questions: [
          {
            type: 'multiple_choice',
            text: '빈칸에 알맞은 것은 무엇일까요? "If I ___ rich, I would travel the world."',
            choices: ['am', 'were', 'have been', 'will be'],
            answerIndex: 1,
            explanation:
              '지금 사실과 반대를 상상하는 가정법 과거라 be동사는 주어와 상관없이 were를 주로 써요.',
            bloomLevel: 'apply',
          },
          {
            type: 'multiple_choice',
            text: '가정법 과거가 나타내는 것은 무엇일까요?',
            choices: [
              '현재 사실과 반대되는 상상',
              '과거에 실제로 일어난 일',
              '미래의 확실한 계획',
              '지금의 습관',
            ],
            answerIndex: 0,
            explanation:
              '형태는 과거형이지만 뜻은 지금 사실과 반대되는 상상이에요. 과거 사실의 반대는 가정법 과거완료예요.',
            bloomLevel: 'understand',
          },
          {
            type: 'short_answer',
            text: '빈칸에 have를 알맞게 바꿔 쓰세요. "If I ___ a car, I would drive you home."',
            acceptedAnswers: ['had'],
            explanation:
              '지금 차가 없다는 사실의 반대를 상상하니 If절에 과거형 had를 써요.',
            bloomLevel: 'apply',
          },
          {
            type: 'essay',
            text: '"If I had time, I would help you."가 실제로 뜻하는 상황을 설명하고, 가정법 과거의 형태를 써 보세요.',
            rubric: [
              {
                criterion: '지금 시간이 없다(현재 사실의 반대)는 뜻',
                points: 2,
                groups: [['없', '반대']],
              },
              {
                criterion: 'If + 과거형, would + 동사원형 형태',
                points: 2,
                groups: [['과거'], ['would']],
              },
            ],
            modelAnswer:
              '실제로는 지금 시간이 없어서 도와줄 수 없다는 뜻이다. 가정법 과거는 "If + 주어 + 과거형, 주어 + would + 동사원형"으로 현재 사실과 반대되는 상상을 나타낸다.',
            explanation:
              '형태(과거형)와 뜻(현재 사실의 반대)이 어긋난다는 점이 핵심이에요.',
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
