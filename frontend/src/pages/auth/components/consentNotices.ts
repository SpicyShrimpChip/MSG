import type { SocialProviderId } from '@/types';

// 회원가입과 마이페이지가 함께 쓰는 개인정보 안내 문구 (항목·목적·근거·보유 기간)
export interface Notice {
  label: string;
  value: string;
}

const REQUIRED_BASIS: Notice = {
  label: '근거',
  value: '서비스 이용 계약의 이행(「개인정보 보호법」 제15조제1항제4호)',
};

export const REQUIRED_NOTICE: Notice[] = [
  { label: '항목', value: '이메일, 이름, 비밀번호(암호화해서 저장)' },
  { label: '목적', value: '회원 관리와 학습 서비스 제공' },
  REQUIRED_BASIS,
  {
    label: '보유 기간',
    value:
      '탈퇴할 때까지. 탈퇴 뒤 30일 동안은 같은 이메일로 다시 가입할 수 없도록, 이메일을 되돌릴 수 없게 바꾼 값만 30일 보관해요',
  },
];

// 소셜 가입 마무리 화면용. 비밀번호를 만들지 않고, 제공사에서 받은 정보는 이 화면에서 가입을 마칠 때 처음 저장한다
// (카카오 정책: 가입 전 저장 금지, Google도 같게). 닉네임·이름은 이름 칸의 처음 값으로만 쓰고 따로 저장하지 않는다.
// 처리방침 2·4·11번과 같게 맞춘다. Google은 서버가 연결을 끊을 수 없어(토큰을 저장하지 않음) 해제 방법을 안내한다
const SOCIAL_SIGNUP_NOTICES: Record<SocialProviderId, Notice[]> = {
  kakao: [
    {
      label: '항목',
      value:
        '카카오 회원번호, 카카오 계정 이메일, 이름(카카오 닉네임 제공에 동의했다면 처음 값으로 채워요). 비밀번호는 만들지 않아요',
    },
    { label: '목적', value: '회원 관리(카카오 로그인)와 학습 서비스 제공' },
    REQUIRED_BASIS,
    {
      label: '보유 기간',
      value:
        '이 화면에서 가입을 마치지 않으면 저장하지 않아요. 가입하면 탈퇴할 때까지 보관하고, 탈퇴하면 바로 지우고 카카오 연결도 끊어요. 탈퇴 뒤 30일 동안은 같은 이메일로 다시 가입할 수 없도록, 카카오에서 받은 이메일을 되돌릴 수 없게 바꾼 값만 30일 보관해요',
    },
  ],
  google: [
    {
      label: '항목',
      value:
        'Google 계정 고유 번호, Google 계정 이메일, 이름(Google 계정 이름을 처음 값으로 채워요). 비밀번호는 만들지 않아요',
    },
    { label: '목적', value: '회원 관리(Google 로그인)와 학습 서비스 제공' },
    REQUIRED_BASIS,
    {
      label: '보유 기간',
      value:
        '이 화면에서 가입을 마치지 않으면 저장하지 않아요. 가입하면 탈퇴할 때까지 보관하고, 탈퇴하면 바로 지워요. Google 쪽 연결은 Google 계정 설정의 "서드 파티 앱 및 서비스"에서 해제할 수 있어요. 탈퇴 뒤 30일 동안은 같은 이메일로 다시 가입할 수 없도록, Google에서 받은 이메일을 되돌릴 수 없게 바꾼 값만 30일 보관해요',
    },
  ],
};

export function socialSignupNotice(provider: SocialProviderId): Notice[] {
  return SOCIAL_SIGNUP_NOTICES[provider];
}

export const AI_CONSENT_NOTICE: Notice[] = [
  {
    label: '항목',
    value: '내가 직접 고른 AI 대화(이메일·전화번호 같은 개인정보를 가린 글)',
  },
  { label: '목적', value: '개념별 숙련도 분석과 판단 근거 보여 주기' },
  { label: '보유 기간', value: '동의를 철회하거나 탈퇴할 때까지' },
];

// AI 퀴즈 처리 동의(선택). 대화 분석 동의와 목적·항목이 달라 따로 받는다.
// 받는 곳(제공사)은 11/6 확정(OpenAI·Anthropic·Google). 국가·제공사 쪽 보관 기간은 처리방침 7·8번에 적었다
export const AI_QUIZ_CONSENT_NOTICE: Notice[] = [
  {
    label: '항목',
    value:
      '퀴즈·사전·사후평가를 만들 때 고른 과목 이름·개념·시험 범위·관심 직무 분야, 사후평가 때 사전평가 문제 글, 주관식·서술형 퀴즈에 쓴 내 답, 자료로 요약·핵심 개념·퀴즈를 만들 때 고른 자료 본문 일부(최대 1만 2천 자, 요청마다 따로 확인). 이메일·전화번호 같은 개인정보로 보이는 부분은 가리고 보내요(이름·주소·학번처럼 형식으로 찾을 수 없는 정보는 가리지 못해요)',
  },
  {
    label: '목적',
    value:
      '학습 목적에 맞는 퀴즈 문제 만들기, 학습 자료 요약·핵심 개념 정리, 주관식·서술형 답 채점',
  },
  {
    label: '받는 곳',
    value:
      '외부 생성형 AI 서비스(API): OpenAI, Anthropic, Google. 자세한 내용은 개인정보 처리방침 7·8번에 있어요',
  },
  {
    label: '보유 기간',
    value:
      '만든 퀴즈와 채점 결과는 내가 지우거나 탈퇴할 때까지. 외부 AI 제공사가 보관하는 기간은 개인정보 처리방침 8번에 있어요',
  },
];
