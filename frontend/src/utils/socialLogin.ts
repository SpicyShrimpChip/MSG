import type {
  JobField,
  LearningPurpose,
  LoginMethods,
  SocialProviderId,
  SocialSignupInput,
} from '@/types';

// 소셜(카카오·구글) 로그인 화면 도우미. 서버 계약은 docs/frontend-requests.md 5-11절

// 화면에 보이는 제공사 이름. 구글은 브랜드 규칙대로 "Google"로 쓴다
export const SOCIAL_PROVIDER_NAME: Record<SocialProviderId, string> = {
  kakao: '카카오',
  google: 'Google',
};

// 버튼을 보여 줄 순서 (서버 목록도 같은 순서)
export const SOCIAL_PROVIDERS: SocialProviderId[] = ['kakao', 'google'];

const HOME = '/';
const MAX_RETURN_TO_LENGTH = 200;

// 로그인 뒤 돌아갈 경로. 사이트 안의 경로(/로 시작)만 받고 아니면 첫 화면으로 바꾼다 (열린 리다이렉트 방지).
// 백엔드 ReturnTo.sanitize와 같은 규칙이다
export function safeReturnTo(raw: string | null | undefined): string {
  if (
    !raw ||
    raw.length > MAX_RETURN_TO_LENGTH ||
    !raw.startsWith('/') ||
    // //evil.com, /\evil.com 은 브라우저가 다른 사이트 주소로 읽는다
    raw[1] === '/' ||
    raw[1] === '\\'
  ) {
    return HOME;
  }
  for (const ch of raw) {
    const code = ch.charCodeAt(0);
    if (ch === '\\' || code < 0x20 || code === 0x7f) return HOME;
  }
  return raw;
}

export interface LoginMethodRow {
  key: 'password' | SocialProviderId;
  label: string;
  connected: boolean;
}

// 마이페이지 "로그인 방법" 줄. 소셜은 서버에서 켜진 제공사(enabled)와 이미 연결된 제공사만 보여 준다
// (꺼진 제공사를 "연결 안 됨"으로 보여 주면 연결하는 방법 안내가 틀린 말이 된다)
export function loginMethodRows(
  methods: LoginMethods,
  enabled: readonly string[],
): LoginMethodRow[] {
  const social = SOCIAL_PROVIDERS.filter(
    (id) => enabled.includes(id) || methods.linkedProviders.includes(id),
  ).map((id) => ({
    key: id,
    label: SOCIAL_PROVIDER_NAME[id],
    connected: methods.linkedProviders.includes(id),
  }));
  return [
    {
      key: 'password',
      label: '이메일·비밀번호',
      connected: methods.hasPassword,
    },
    ...social,
  ];
}

// "로그인 방법" 아래 안내 한 줄. 연결 안 된 소셜이 없으면 null.
// 연결은 로그인 화면에서 그 제공사로 로그인해 같은 이메일 계정의 비밀번호를 확인할 때만 된다(서버 SocialLoginService).
// 비밀번호가 없는 계정은 주인을 확인할 방법이 없어 연결할 수 없다
export function loginMethodHint(
  methods: LoginMethods,
  rows: LoginMethodRow[],
): string | null {
  if (!rows.some((row) => row.key !== 'password' && !row.connected)) {
    return null;
  }
  if (!methods.hasPassword) {
    const joinedWith = methods.linkedProviders[0];
    return joinedWith
      ? `${SOCIAL_PROVIDER_NAME[joinedWith]}로 가입한 계정이라 다른 로그인 방법은 연결할 수 없어요.`
      : null;
  }
  return '연결 안 된 방법은 로그아웃한 뒤 같은 이메일의 그 계정으로 로그인하면, 비밀번호를 한 번 확인하고 연결돼요.';
}

// 소셜 로그인 시작 주소. axios가 아니라 브라우저 이동(window.location.assign)으로 연다
export function socialStartUrl(
  provider: SocialProviderId,
  returnTo?: string,
): string {
  return `/api/auth/${provider}/start?returnTo=${encodeURIComponent(safeReturnTo(returnTo))}`;
}

// 소셜 로그인 실패 안내가 뜨는 로그인 화면 주소. 돌아갈 화면이 첫 화면이 아니면 같이 넘긴다 (서버 콜백의 실패 주소와 같은 모양)
export function socialLoginErrorPath(code: string, returnTo?: string): string {
  const path = `/login?socialError=${encodeURIComponent(code)}`;
  const target = safeReturnTo(returnTo);
  return target === HOME
    ? path
    : `${path}&returnTo=${encodeURIComponent(target)}`;
}

// 서버가 실패 주소에 제공사를 알려 주지 않아, 카카오·Google 어느 쪽에서 왔어도 맞는 문구로 쓴다
const GENERAL_ERROR =
  '소셜 로그인 중 문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.';

const SOCIAL_ERROR_MESSAGES: Record<string, string | null> = {
  state: '로그인 확인 시간이 지났어요. 다시 시도해 주세요.',
  // 사용자가 동의 화면에서 취소한 것이므로 조용히 로그인 화면만 보여 준다
  cancelled: null,
  email_required: '로그인한 계정의 이메일 제공에 동의해야 가입할 수 있어요.',
  email_unverified: '로그인한 계정의 이메일 인증을 마친 뒤 다시 시도해 주세요.',
  rejoin_restricted: '탈퇴한 이메일은 30일 동안 다시 가입할 수 없어요.',
  // 같은 이메일 계정에 같은 제공사의 다른 계정이 이미 연결됐거나, 그 계정이 비밀번호 없이 다른 소셜로만 가입한 경우
  link_conflict:
    '이 이메일로 가입한 계정에는 이 방법으로 연결할 수 없어요. 처음 가입한 방법으로 로그인해 주세요.',
};

// 로그인 화면 주소의 ?socialError=코드 를 보여 줄 문구로 바꾼다. 보여 줄 게 없으면 null
export function socialErrorMessage(code: string | null): string | null {
  if (!code) return null;
  return Object.hasOwn(SOCIAL_ERROR_MESSAGES, code)
    ? SOCIAL_ERROR_MESSAGES[code]
    : GENERAL_ERROR;
}

const MAX_NAME_LENGTH = 30;

// 가입 마무리 화면의 이름 칸 처음 값: 카카오 닉네임(선택 동의)·Google 이름. 없으면 빈 칸
export function initialSocialName(nickname: string | null): string {
  return (nickname ?? '').trim().slice(0, MAX_NAME_LENGTH);
}

interface SocialSignupForm {
  name: string;
  // 이용약관·개인정보 수집·이용 안내 확인 (일반 가입과 같은 체크 하나)
  acknowledged: boolean;
  aiConsent: boolean;
  aiQuizConsent: boolean;
  profile: {
    learningPurpose: LearningPurpose;
    jobField: JobField | null;
    jobFieldOther: string;
  };
}

// 가입 마무리 화면의 입력을 서버 요청 모양으로 바꾼다 (일반 가입 SignupPage와 같은 규칙)
export function buildSocialSignupInput(
  form: SocialSignupForm,
): SocialSignupInput {
  const { profile } = form;
  return {
    name: form.name.trim(),
    agreedTerms: form.acknowledged,
    agreedPrivacy: form.acknowledged,
    agreedAiAnalysis: form.aiConsent,
    agreedAiQuiz: form.aiQuizConsent,
    learningPurpose: profile.learningPurpose,
    jobField: profile.jobField,
    jobFieldOther:
      profile.jobField === 'other' ? profile.jobFieldOther.trim() : null,
  };
}
