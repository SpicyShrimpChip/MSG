import { useState, type SubmitEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  formatCountdown,
  useCountdown,
  useEmailFeatures,
  useSingleFlightMutation,
} from '@/hooks';
import { useLocation, useNavigate } from 'react-router-dom';
import { ME_QUERY_KEY, login, requestSignupCode, signup } from '@/api';
import { NO_BACKEND } from '@/store';
import {
  Button,
  FormRow,
  LearningProfileFields,
  PasswordInput,
  TextInput,
  ErrorText,
  type LearningProfileValue,
} from '@/components';
import type { SignupInput } from '@/types';
import { isPasswordValid } from '@/utils';
import AuthCard from './components/AuthCard';
import EmailCodeInput from './components/EmailCodeInput';
import SocialLoginButtons from './components/SocialLoginButtons';
import MockAuthNotice from './components/MockAuthNotice';
import PasswordRules from './components/PasswordRules';
import SignupAgreements from './components/SignupAgreements';
import TurnstileWidget from './components/TurnstileWidget';
import { signupThenLogin } from './signupThenLogin';
import { TURNSTILE_SITE_KEY } from './components/turnstile';

// 자동 가입 방지는 사이트 키가 있고 실제 서버와 연결된 모드에서만 (백엔드가 없는 빌드에는 가입이 없다)
const BOT_CHECK_ON = TURNSTILE_SITE_KEY !== '' && !NO_BACKEND;

interface SignupLocationState {
  // 가입 뒤 이어서 갈 화면 (메인 시작 안내·로그인 화면이 넘겨 준다)
  from?: string;
}

function SignupPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { from } = (useLocation().state ?? {}) as SignupLocationState;
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  // 이용약관·개인정보 수집·이용 안내 확인(필수)과 AI 대화 분석 동의(선택)
  const [acknowledged, setAcknowledged] = useState(false);
  const [aiConsent, setAiConsent] = useState(false);
  const [aiQuizConsent, setAiQuizConsent] = useState(false);
  // 학습 목적·관심 직무 (선택, 마이페이지에서 바꿀 수 있다)
  const [profile, setProfile] = useState<LearningProfileValue>({
    learningPurpose: 'undecided',
    jobField: null,
    jobFieldOther: '',
  });
  const mismatch = confirm !== '' && confirm !== password;
  // 이메일 인증(서버 스위치가 켜졌을 때만): 코드를 보낸 이메일과 입력한 코드. 이메일을 고치면 다시 받아야 한다
  const verification = useEmailFeatures().data?.signupVerification === true;
  const [codeSentTo, setCodeSentTo] = useState<string | null>(null);
  const [emailCode, setEmailCode] = useState('');
  // 보낸 코드의 남은 시간과 다시 받을 수 있을 때까지 남은 시간 (서버가 알려 준 값으로 센다)
  const codeTimer = useCountdown();
  const resendTimer = useCountdown();
  const codeSent = codeSentTo === email.trim().toLowerCase();
  const codeReady =
    !verification || (codeSent && emailCode.length === 6 && !codeTimer.expired);
  const sendCode = useSingleFlightMutation({
    mutationFn: requestSignupCode,
    onSuccess: (timing, input) => {
      setCodeSentTo(input.email.toLowerCase());
      setEmailCode('');
      if (timing) {
        codeTimer.start(timing.expiresInSeconds);
        resendTimer.start(timing.resendAfterSeconds);
      } else {
        codeTimer.reset();
        resendTimer.reset();
      }
    },
  });
  const waitingResend = codeSent && resendTimer.remaining > 0;
  const [botToken, setBotToken] = useState<string | null>(null);
  // 늘리면 자동 가입 방지 확인을 새로 한다
  const [botResetKey, setBotResetKey] = useState(0);
  const botCheckPending = BOT_CHECK_ON && !botToken;

  const mutation = useSingleFlightMutation({
    mutationFn: (input: SignupInput) =>
      signupThenLogin(input, { signup, login }),
    onSuccess: ({ user, loggedIn }) => {
      if (loggedIn) {
        // 로그인 화면과 같게: 이전 화면 데이터를 비우고 내 정보를 넣은 뒤 가입 전에 고른 화면으로
        queryClient.clear();
        queryClient.setQueryData(ME_QUERY_KEY, user);
        navigate(from ?? '/', { replace: true });
        return;
      }
      // 로그인만 실패했으면(시도 제한 등) 로그인 화면에서 이어 간다
      navigate('/login', { state: { signedUpEmail: user.email, from } });
    },
    // 토큰은 한 번만 쓸 수 있어서, 가입이 실패하면(이메일 중복 등) 확인을 새로 받는다
    onError: () => {
      if (BOT_CHECK_ON) setBotResetKey((key) => key + 1);
    },
  });

  // 입력을 고치면 지난 가입 실패 문구(이메일 중복 등)를 지운다
  const clearError = () => {
    if (mutation.isError) mutation.reset();
  };

  const handleSubmit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!isPasswordValid(password) || password !== confirm) return;
    if (mutation.isPending || botCheckPending || !codeReady) return;
    // 서버에서도 같은 규칙으로 다시 검사한다 (이메일 중복, 비밀번호 규칙, 필수 동의)
    mutation.mutate({
      email: email.trim(),
      name: name.trim(),
      password,
      passwordConfirm: confirm,
      // 안내 확인 하나로 이용약관·개인정보 안내를 함께 확인한다 (서버 필드는 그대로)
      agreedTerms: acknowledged,
      agreedPrivacy: acknowledged,
      agreedAiAnalysis: aiConsent,
      agreedAiQuiz: aiQuizConsent,
      learningPurpose: profile.learningPurpose,
      jobField: profile.jobField,
      jobFieldOther:
        profile.jobField === 'other' ? profile.jobFieldOther.trim() : null,
      ...(BOT_CHECK_ON && botToken ? { turnstileToken: botToken } : {}),
      ...(verification ? { emailCode } : {}),
    });
  };

  return (
    <AuthCard title="회원가입" wide>
      <form onSubmit={handleSubmit} className="flex flex-col gap-8">
        <MockAuthNotice from={from} />
        {/* 카카오·Google로도 가입할 수 있다. 처음이면 이메일·비밀번호 없이 약관 동의만 받는 가입 마무리 화면으로 간다 */}
        <SocialLoginButtons returnTo={from} divider="after" />
        <div className="flex flex-col gap-6">
          <FormRow label="이메일" htmlFor="signup-email" required>
            <div className="flex gap-2">
              <TextInput
                id="signup-email"
                type="email"
                autoComplete="email"
                required
                placeholder="name@example.com"
                className="min-w-0 flex-1"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearError();
                  if (sendCode.isError) sendCode.reset();
                }}
              />
              {verification && (
                <Button
                  type="button"
                  variant="secondary"
                  className="shrink-0 px-4"
                  disabled={
                    sendCode.isPending || email.trim() === '' || waitingResend
                  }
                  onClick={() => {
                    if (sendCode.isPending) return;
                    sendCode.mutate({ email: email.trim() });
                  }}
                >
                  {sendCode.isPending
                    ? '보내는 중…'
                    : waitingResend
                      ? `다시 받기 ${formatCountdown(resendTimer.remaining)}`
                      : codeSent
                        ? '코드 다시 받기'
                        : '인증 코드 받기'}
                </Button>
              )}
              <span role="status" className="sr-only">
                {sendCode.isPending ? '인증 코드를 보내고 있어요' : ''}
              </span>
            </div>
            {verification && codeSent && !sendCode.isError && (
              <p role="status" className="text-caption text-ink-soft">
                {codeTimer.expired
                  ? '코드를 쓸 수 있는 시간이 지났어요. 코드를 다시 받아 주세요.'
                  : '인증 코드를 보냈어요. 메일이 안 보이면 스팸함도 확인해 주세요.'}
              </p>
            )}
            <ErrorText error={sendCode.error} />
          </FormRow>
          {verification && codeSent && (
            <FormRow label="인증 코드" htmlFor="signup-email-code" required>
              <EmailCodeInput
                id="signup-email-code"
                remaining={codeTimer.running ? codeTimer.remaining : null}
                required
                placeholder="메일로 받은 6자리 숫자"
                value={emailCode}
                onChange={(e) => {
                  setEmailCode(e.target.value.replace(/\D/g, ''));
                  clearError();
                }}
              />
            </FormRow>
          )}
          <FormRow label="비밀번호" htmlFor="signup-password" required>
            <PasswordInput
              id="signup-password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                clearError();
              }}
              aria-describedby="signup-password-rules"
            />
            <PasswordRules id="signup-password-rules" password={password} />
          </FormRow>
          <FormRow
            label="비밀번호 확인"
            htmlFor="signup-password-confirm"
            required
            error={
              mismatch ? '비밀번호가 서로 달라요. 다시 확인해 주세요.' : ''
            }
          >
            <PasswordInput
              id="signup-password-confirm"
              autoComplete="new-password"
              required
              value={confirm}
              onChange={(e) => {
                setConfirm(e.target.value);
                clearError();
              }}
              aria-invalid={mismatch ? true : undefined}
              aria-describedby="signup-password-confirm-error"
            />
          </FormRow>
          <FormRow label="이름" htmlFor="signup-name" required>
            <TextInput
              id="signup-name"
              type="text"
              autoComplete="name"
              required
              maxLength={30}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                clearError();
              }}
            />
          </FormRow>
        </div>

        <section
          aria-labelledby="signup-learning"
          className="flex flex-col gap-3"
        >
          <h2
            id="signup-learning"
            className="text-lg font-semibold text-heading"
          >
            학습 목적{' '}
            <span className="text-body font-medium text-ink-muted">(선택)</span>
          </h2>
          <LearningProfileFields
            idPrefix="signup"
            value={profile}
            onChange={setProfile}
          />
        </section>

        <SignupAgreements
          acknowledged={acknowledged}
          onAcknowledgedChange={setAcknowledged}
          aiConsent={aiConsent}
          onAiConsentChange={setAiConsent}
          aiQuizConsent={aiQuizConsent}
          onAiQuizConsentChange={setAiQuizConsent}
        />

        {BOT_CHECK_ON && (
          <TurnstileWidget onToken={setBotToken} resetKey={botResetKey} />
        )}

        <ErrorText error={mutation.error} />

        <div className="flex">
          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={
              !isPasswordValid(password) ||
              password !== confirm ||
              mutation.isPending ||
              botCheckPending ||
              !codeReady
            }
          >
            가입하기
          </Button>
        </div>
      </form>
    </AuthCard>
  );
}

export default SignupPage;
