// 백엔드 UserResponse와 같은 모양. 비밀번호·토큰은 들어오지 않는다
export interface User {
  id: number;
  email: string;
  name: string;
  aiAnalysisConsent: boolean;
  // 관리자 메뉴를 보일지 정하는 데만 쓴다. 권한은 서버가 매번 확인한다
  role: 'USER' | 'ADMIN';
  // AI 퀴즈 처리 동의(선택, 대화 분석 동의와 별도). 퀴즈 만들기·주관식·서술형 AI 채점에 필요
  aiQuizConsent: boolean;
  // 주된 학습 목적·관심 직무 (마이페이지에서 바꾼다)
  learningPurpose: LearningPurpose;
  jobField: JobField | null;
  jobFieldOther: string | null;
  // 비밀번호로 로그인할 수 있는지. 소셜(카카오·Google)로만 가입한 계정은 false (탈퇴 때 비밀번호 대신 "탈퇴"를 입력한다)
  hasPassword: boolean;
}

export type SocialProviderId = 'kakao' | 'google';

// 마이페이지 "로그인 방법" (GET /api/users/me/login-methods). 백엔드 LoginMethodsResponse와 같은 모양
export interface LoginMethods {
  // 이메일·비밀번호로 로그인할 수 있는지. false면 소셜로만 가입한 계정
  hasPassword: boolean;
  // 연결된 소셜 로그인(카카오, 구글 순). 없으면 []
  linkedProviders: SocialProviderId[];
}

export type LearningPurpose =
  'exam_prep' | 'self_development' | 'work' | 'undecided';

// 목록은 constants/learning.ts(JOB_FIELDS)와 백엔드 JobField에 같이 둔다
export type JobField =
  | 'it_consulting'
  | 'network_security'
  | 'software_development'
  | 'data_analysis'
  | 'system_cloud_operations'
  | 'other';

// 학습 목적·관심 직무 바꾸기 (PATCH /api/users/me/profile)
export interface LearningProfileInput {
  learningPurpose: LearningPurpose;
  jobField: JobField | null;
  jobFieldOther: string | null;
}

// 회원가입 요청 (POST /api/auth/signup)
export interface SignupInput {
  email: string;
  name: string;
  password: string;
  passwordConfirm: string;
  agreedTerms: boolean;
  agreedPrivacy: boolean;
  // 선택 동의
  agreedAiAnalysis: boolean;
  // 선택 동의 (빠지면 서버가 false)
  agreedAiQuiz?: boolean;
  // 선택. 빠지면 서버가 '아직 정하지 않음'으로 둔다
  learningPurpose?: LearningPurpose;
  jobField?: JobField | null;
  jobFieldOther?: string | null;
  // 자동 가입 방지 확인 토큰 (Turnstile을 켰을 때만)
  turnstileToken?: string;
  // 이메일로 받은 가입 인증 코드 (EmailFeatures.signupVerification이 true일 때만)
  emailCode?: string;
}

// 소셜 로그인(카카오·구글)으로 처음 온 사용자의 가입 마무리 정보 (GET /api/auth/social/pending, 서버 DB에는 아직 없다)
export interface PendingSocialSignup {
  provider: SocialProviderId;
  // 제공사가 확인한 이메일. 가입하면 이 이메일로 계정이 생긴다
  email: string;
  // 카카오 닉네임·구글 이름. 이름 칸의 처음 값으로 쓴다
  nickname: string | null;
}

// 소셜 가입 마무리 (POST /api/auth/social/signup). 일반 가입에서 이메일·비밀번호·자동 가입 방지 확인만 뺐다
export interface SocialSignupInput {
  name: string;
  agreedTerms: boolean;
  agreedPrivacy: boolean;
  agreedAiAnalysis: boolean;
  agreedAiQuiz: boolean;
  learningPurpose?: LearningPurpose;
  jobField?: JobField | null;
  jobFieldOther?: string | null;
}

// 탈퇴 확인 (DELETE /api/users/me). 비밀번호가 있는 계정은 password, 없는 계정(카카오·Google로만 가입)은 confirmText "탈퇴"
export type DeleteAccountInput = { password: string } | { confirmText: string };

export interface LoginInput {
  email: string;
  password: string;
  // 가입한 이메일 확인 코드 (로그인 응답이 EmailVerificationPending이었을 때만)
  emailCode?: string;
}

// 비밀번호는 맞지만 가입한 이메일을 아직 확인하지 않아 로그인하지 않은 결과 (서버 LOGIN_EMAIL_VERIFICATION).
// 서버가 가입한 이메일로 코드를 보냈으니 같은 이메일·비밀번호와 emailCode로 다시 로그인한다. 한 번 확인하면 다시 묻지 않는다
export interface EmailVerificationPending {
  emailVerificationRequired: true;
  // 보낸 코드의 남은 시간. 이 값을 주기 전의 서버면 null
  emailCode: EmailCodeTiming | null;
}

// 보낸 인증 코드의 남은 시간 (백엔드 EmailCodeTimingResponse). 화면은 이 값으로 입력란 타이머와 다시 받기 대기 시간을 센다
export interface EmailCodeTiming {
  // 코드를 쓸 수 있는 남은 초
  expiresInSeconds: number;
  // 다시 받을 수 있을 때까지 남은 초 (0이면 바로)
  resendAfterSeconds: number;
}

// 이메일 인증 기능 상태 (백엔드 EmailFeaturesResponse)
export interface EmailFeatures {
  // 이메일 가입에 인증 코드가 필요한지. true면 가입 전에 코드를 받아 SignupInput.emailCode로 보낸다
  signupVerification: boolean;
  // 비밀번호 재설정 메일을 보낼 수 있는지
  passwordReset: boolean;
}

// 회원가입 인증 코드 요청 (백엔드 SignupCodeRequest)
export interface SignupCodeInput {
  email: string;
}

// 비밀번호 재설정 인증 코드 요청 (백엔드 PasswordResetCodeRequest)
export interface PasswordResetCodeInput {
  email: string;
}

// 비밀번호 재설정 (백엔드 PasswordResetRequest). 새 비밀번호 규칙은 회원가입과 같다
export interface PasswordResetInput {
  email: string;
  code: string;
  newPassword: string;
  newPasswordConfirm: string;
}

// Refresh Token은 응답 본문이 아니라 HttpOnly 쿠키로 온다
export interface LoginResult {
  accessToken: string;
  user: User;
}
