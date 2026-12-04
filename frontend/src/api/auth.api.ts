import type {
  DeleteAccountInput,
  EmailCodeTiming,
  EmailFeatures,
  EmailVerificationPending,
  LearningProfileInput,
  LoginInput,
  LoginMethods,
  LoginResult,
  PasswordResetCodeInput,
  PasswordResetInput,
  PendingSocialSignup,
  SignupCodeInput,
  SignupInput,
  SocialSignupInput,
  User,
} from '@/types';
import { hasSessionHint, useAuthStore } from '@/store/useAuthStore';
import { refreshAccessToken } from './axios';
import { NO_BACKEND, useDemoStore } from '@/store/useDemoStore';
import { MAIL_REQUEST_TIMEOUT_MS, request } from './request';

// 인증은 목업 없이 항상 실제 백엔드를 부른다 (가짜 로그인은 보안 흐름을 검증할 수 없다)

// React Query에서 내 정보를 담는 키. 로그아웃·다른 계정 로그인 때 캐시를 비운다
export const ME_QUERY_KEY = ['me'] as const;

export const EMAIL_FEATURES_QUERY_KEY = ['email-features'] as const;

// 이메일 인증 기능 상태(가입 인증 코드가 필요한지, 비밀번호 재설정 메일을 보낼 수 있는지). 확정: Swagger `인증` GET /api/auth/email-features
export function getEmailFeatures(): Promise<EmailFeatures> {
  return request<EmailFeatures>({ method: 'GET', url: '/auth/email-features' });
}

// 가입할 이메일로 인증 코드를 받는다. 확정: Swagger `인증` POST /api/auth/signup/code
// 이미 가입한 이메일·탈퇴 뒤 재가입 제한이면 409, 같은 이메일 60초 간격·24시간 5통과 같은 곳의 요청이 너무 많으면 429,
// 메일을 보내지 못하면 503, 서버에서 가입 인증이 꺼져 있으면 400
// 성공하면 보낸 코드의 남은 시간을 준다(이 값을 주기 전의 서버면 null)
export function requestSignupCode(
  input: SignupCodeInput,
): Promise<EmailCodeTiming | null> {
  return request<EmailCodeTiming | null>({
    method: 'POST',
    url: '/auth/signup/code',
    timeout: MAIL_REQUEST_TIMEOUT_MS,
    data: input,
  });
}

export function signup(input: SignupInput): Promise<User> {
  return request<User>({ method: 'POST', url: '/auth/signup', data: input });
}

// 비밀번호로 로그인한다. 가입한 이메일을 아직 확인하지 않은 계정이면(서버 스위치가 켜졌을 때) 로그인하지 않고
// EmailVerificationPending을 돌려준다: 서버가 가입한 이메일로 코드를 보냈으니 emailCode를 넣어 다시 부른다(틀리면 400)
export async function login(
  input: LoginInput,
): Promise<LoginResult | EmailVerificationPending> {
  const result = await request<
    | (LoginResult & { emailVerificationRequired?: false })
    | (Omit<EmailVerificationPending, 'emailCode'> & {
        accessToken: null;
        user: null;
        emailCode?: EmailCodeTiming | null;
      })
  >({
    method: 'POST',
    url: '/auth/login',
    timeout: MAIL_REQUEST_TIMEOUT_MS,
    data: input,
  });
  if (result.emailVerificationRequired) {
    return {
      emailVerificationRequired: true,
      emailCode: result.emailCode ?? null,
    };
  }
  startSession(result.accessToken);
  return { accessToken: result.accessToken, user: result.user };
}

// 로그인 확인 코드를 다시 받는다. 확정: Swagger `인증` POST /api/auth/login/code
// 비밀번호를 로그인과 같이 확인한다(틀리면 401·429). 60초 간격·24시간 5통(429), 이미 확인한 계정이면 400
// 성공하면 보낸 코드의 남은 시간을 준다(이 값을 주기 전의 서버면 null)
export function resendLoginCode(
  input: LoginInput,
): Promise<EmailCodeTiming | null> {
  return request<EmailCodeTiming | null>({
    method: 'POST',
    url: '/auth/login/code',
    timeout: MAIL_REQUEST_TIMEOUT_MS,
    data: { email: input.email, password: input.password },
  });
}

// 로그인·소셜 가입 마무리가 성공하면 부른다
function startSession(accessToken: string) {
  useAuthStore.getState().setAccessToken(accessToken);
  // 체험 중에 로그인하면 체험을 끝낸다 (그 뒤로는 예시가 아니라 내 데이터를 읽는다)
  if (useDemoStore.getState().active) useDemoStore.getState().end();
}

export const SOCIAL_PROVIDERS_QUERY_KEY = ['social-providers'] as const;

// 서버에서 쓸 수 있는 소셜 로그인 (키가 있는 제공사만, 카카오·구글 순). 확정: Swagger `소셜 로그인`
export function getSocialProviders(): Promise<string[]> {
  return request<string[]>({ method: 'GET', url: '/auth/social/providers' });
}

// 소셜 로그인으로 처음 온 사용자의 가입 마무리 정보. 가입 마무리 쿠키(10분)가 없거나 만료면 401
export function getPendingSocialSignup(): Promise<PendingSocialSignup> {
  return request<PendingSocialSignup>({
    method: 'GET',
    url: '/auth/social/pending',
  });
}

// 소셜 가입 마무리: 약관 동의를 받아 계정을 만들고 바로 로그인한다 (응답은 로그인과 같다)
export async function completeSocialSignup(
  input: SocialSignupInput,
): Promise<LoginResult> {
  const result = await request<LoginResult>({
    method: 'POST',
    url: '/auth/social/signup',
    data: input,
  });
  startSession(result.accessToken);
  return result;
}

// 비밀번호 재설정 인증 코드를 메일로 받는다. 확정: Swagger `인증` POST /api/auth/password-reset/code
// 가입하지 않은 이메일·소셜로만 가입한 계정도 같은 성공 응답이다(메일은 가지 않는다). 같은 이메일 60초 간격·24시간 5통과
// 같은 곳의 요청이 너무 많으면 429, 메일 기능이 꺼져 있거나 보내지 못하면 503
// 성공하면 보낸 코드의 남은 시간을 준다(이 값을 주기 전의 서버면 null)
export function requestPasswordResetCode(
  input: PasswordResetCodeInput,
): Promise<EmailCodeTiming | null> {
  return request<EmailCodeTiming | null>({
    method: 'POST',
    url: '/auth/password-reset/code',
    timeout: MAIL_REQUEST_TIMEOUT_MS,
    data: input,
  });
}

// 메일로 받은 코드로 새 비밀번호를 정한다. 확정: Swagger `인증` POST /api/auth/password-reset
// 성공하면 그 계정의 모든 로그인 세션이 끝나므로 다시 로그인해야 한다. 코드가 틀리거나 만료됐으면 400
export async function resetPassword(input: PasswordResetInput): Promise<void> {
  await request<null>({
    method: 'POST',
    url: '/auth/password-reset',
    data: input,
  });
}

export async function logout(): Promise<void> {
  try {
    await request<null>({ method: 'POST', url: '/auth/logout' });
  } catch {
    // 서버에 닿지 못해도 브라우저 쪽 세션은 지운다
  } finally {
    useAuthStore.getState().clearSession();
  }
}

export function getMe(): Promise<User> {
  return request<User>({ method: 'GET', url: '/users/me' });
}

export const LOGIN_METHODS_QUERY_KEY = ['me', 'login-methods'] as const;

// 내 로그인 방법(비밀번호 여부, 연결된 카카오·구글). 확정: Swagger `회원` GET /api/users/me/login-methods. 마이페이지가 부른다
export function getLoginMethods(): Promise<LoginMethods> {
  return request<LoginMethods>({
    method: 'GET',
    url: '/users/me/login-methods',
  });
}

// AI 동의를 바꾼다. 확정: Swagger `회원` PATCH /api/users/me/consents. 넘긴 항목만 보내고, 바뀐 내 정보를 돌려준다
// - aiAnalysis: AI 대화 분석 동의. 철회(false)하면 서버가 가져온 대화와 그로부터 계산한 분석 결과를 함께 지운다
// - aiQuiz: AI 퀴즈 처리 동의(대화 분석 동의와 별도). 철회해도 만든 퀴즈·결과는 남고 이후 AI 처리만 멈춘다
export function updateConsents(patch: {
  aiAnalysis?: boolean;
  aiQuiz?: boolean;
}): Promise<User> {
  return request<User>({
    method: 'PATCH',
    url: '/users/me/consents',
    data: patch,
  });
}

// 학습 목적·관심 직무를 바꾼다. 확정: Swagger `회원` PATCH /api/users/me/profile. 바뀐 내 정보를 돌려준다
export function updateLearningProfile(
  input: LearningProfileInput,
): Promise<User> {
  return request<User>({
    method: 'PATCH',
    url: '/users/me/profile',
    data: input,
  });
}

// 소셜 계정(카카오·구글)을 같은 이메일의 비밀번호 계정에 연결한다: 그 계정의 비밀번호를 확인한 뒤 연결하고 로그인한다(응답은 로그인과 같다).
// 틀리면 로그인과 같은 401·429. 확정: Swagger `소셜 로그인` POST /api/auth/social/link
export async function linkSocialAccount(
  password: string,
): Promise<LoginResult> {
  const result = await request<LoginResult>({
    method: 'POST',
    url: '/auth/social/link',
    data: { password },
  });
  startSession(result.accessToken);
  return result;
}

// 탈퇴: 서버가 내 모든 데이터를 지운다(카카오가 연결돼 있으면 연결도 끊는다. 구글은 서버가 끊을 수 없다). 성공하면 브라우저 쪽 세션도 지운다
// 확정: Swagger `회원` DELETE /api/users/me { password } 또는 { confirmText: "탈퇴" }(비밀번호 없는 계정).
// 확인이 틀리면 400, 마지막 관리자 409
export async function deleteAccount(input: DeleteAccountInput): Promise<void> {
  await request<null>({
    method: 'DELETE',
    url: '/users/me',
    data: input,
  });
  useAuthStore.getState().clearSession();
}

// 새로고침 뒤 Refresh Token 쿠키로 로그인 상태를 되살린다. 로그인한 적이 없으면 요청하지 않는다
export async function restoreSession(): Promise<void> {
  const { clearSession, markAnonymous } = useAuthStore.getState();
  // 목업 모드는 로그인이 없다(체험 모드로만 연다). 쿠키는 포트를 가리지 않아서, 같은 PC에서 실제 모드(다른 포트)로
  // 로그인해 둔 세션을 되살리면 상단바만 로그인 상태가 되고 화면은 로그인으로 보내는 어긋남이 생긴다
  // 체험 중에는 서버를 부르지 않는다 (체험을 끝내면 메인을 새로 불러와 그때 되살린다)
  // 표시는 지우지 않는다(같은 브라우저의 로그인한 다른 탭·체험을 끝낸 뒤 새 화면이 되살릴 수 있게)
  if (NO_BACKEND || useDemoStore.getState().active || !hasSessionHint()) {
    markAnonymous();
    return;
  }
  try {
    await refreshAccessToken();
  } catch {
    clearSession();
  }
}
