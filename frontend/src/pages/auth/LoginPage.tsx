import { useState, type SubmitEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  formatCountdown,
  useCountdown,
  useEmailFeatures,
  useSingleFlightMutation,
} from '@/hooks';
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import { ME_QUERY_KEY, login, resendLoginCode } from '@/api';
import {
  Button,
  ErrorText,
  FormRow,
  PasswordInput,
  TextInput,
} from '@/components';
import { safeReturnTo, socialErrorMessage } from '@/utils';
import type { EmailCodeTiming } from '@/types';
import AuthCard from './components/AuthCard';
import EmailCodeInput from './components/EmailCodeInput';
import SocialLoginButtons from './components/SocialLoginButtons';
import MockAuthNotice from './components/MockAuthNotice';

interface LoginLocationState {
  // 로그인 가드가 넘겨 준 원래 주소
  from?: string;
  // 회원가입 직후 넘어온 경우 가입한 이메일
  signedUpEmail?: string;
  // 비밀번호를 재설정한 직후 넘어온 경우 그 이메일
  passwordResetEmail?: string;
}

function LoginPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const state = (useLocation().state ?? {}) as LoginLocationState;
  const [email, setEmail] = useState(
    state.signedUpEmail ?? state.passwordResetEmail ?? '',
  );
  const [password, setPassword] = useState('');
  // 가입한 이메일을 아직 확인하지 않은 계정: 서버가 보낸 코드를 넣어 한 번 확인한다(이메일·비밀번호를 고치면 처음부터)
  const [verifying, setVerifying] = useState(false);
  const [emailCode, setEmailCode] = useState('');
  // 소셜 로그인이 실패해 돌아온 경우 (?socialError=코드). 취소는 문구 없이 돌아온다
  const [searchParams] = useSearchParams();
  const socialError = socialErrorMessage(searchParams.get('socialError'));
  // 돌아갈 화면: 로그인 가드가 넘긴 값, 없으면 소셜 로그인이 실패해 돌아오며 주소에 실려 온 값(?returnTo=, 사이트 안 경로만)
  const returnToParam = searchParams.get('returnTo');
  const from =
    state.from ?? (returnToParam ? safeReturnTo(returnToParam) : undefined);

  // 메일 기능이 꺼진 서버면 비밀번호 재설정 링크를 숨긴다 (상태를 모르면 보여 준다)
  const passwordResetOff = useEmailFeatures().data?.passwordReset === false;

  // 보낸 코드의 남은 시간과 다시 받을 수 있을 때까지 남은 시간 (서버가 알려 준 값으로 센다)
  const codeTimer = useCountdown();
  const resendTimer = useCountdown();
  const startTimers = (timing: EmailCodeTiming | null) => {
    if (timing) {
      codeTimer.start(timing.expiresInSeconds);
      resendTimer.start(timing.resendAfterSeconds);
    } else {
      codeTimer.reset();
      resendTimer.reset();
    }
  };

  const mutation = useSingleFlightMutation({
    mutationFn: login,
    onSuccess: (result) => {
      if ('emailVerificationRequired' in result) {
        setVerifying(true);
        setEmailCode('');
        resend.reset();
        startTimers(result.emailCode);
        return;
      }
      // 이전 사용자의 화면 데이터가 남지 않도록 비우고, 받은 내 정보를 넣어 둔다
      queryClient.clear();
      queryClient.setQueryData(ME_QUERY_KEY, result.user);
      navigate(from ?? '/', { replace: true });
    },
  });

  const resend = useSingleFlightMutation({
    mutationFn: resendLoginCode,
    onSuccess: (timing) => {
      setEmailCode('');
      startTimers(timing);
    },
  });

  // 입력을 고치면 지난 로그인 실패 문구를 지운다
  const clearError = () => {
    if (mutation.isError) mutation.reset();
  };

  // 이메일·비밀번호를 고치면 코드 확인을 처음부터 한다
  const changeCredentials = () => {
    clearError();
    if (verifying) {
      setVerifying(false);
      setEmailCode('');
      resend.reset();
      codeTimer.reset();
      resendTimer.reset();
    }
  };

  const handleSubmit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (mutation.isPending) return;
    if (verifying && (emailCode.length !== 6 || codeTimer.expired)) return;
    mutation.mutate({
      email: email.trim(),
      password,
      ...(verifying ? { emailCode } : {}),
    });
  };

  return (
    <AuthCard title="로그인" description="계정으로 계속해요">
      <form onSubmit={handleSubmit} className="flex w-full flex-col gap-5">
        <MockAuthNotice from={from} />
        <ErrorText message={socialError} />
        {state.signedUpEmail && (
          <p role="status" className="text-body text-ink-soft">
            가입이 완료됐어요. 로그인해 주세요.
          </p>
        )}
        {state.passwordResetEmail && (
          <p role="status" className="text-body text-ink-soft">
            비밀번호를 바꿨어요. 새 비밀번호로 로그인해 주세요.
          </p>
        )}
        <FormRow label="이메일" htmlFor="login-email">
          <TextInput
            id="login-email"
            type="email"
            autoComplete="email"
            required
            placeholder="name@example.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              changeCredentials();
            }}
          />
        </FormRow>
        <FormRow label="비밀번호" htmlFor="login-password">
          <PasswordInput
            id="login-password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              changeCredentials();
            }}
          />
          {!passwordResetOff && (
            <Link
              to="/password-reset"
              // 입력해 둔 이메일을 이어서 쓴다 (주소에는 넣지 않는다)
              state={{ email: email.trim() }}
              className="self-end text-caption font-medium text-ink-soft underline-offset-4 hover:text-primary hover:underline"
            >
              비밀번호를 잊으셨나요?
            </Link>
          )}
        </FormRow>
        {verifying && (
          <>
            <div role="status" className="flex flex-col gap-1 text-body">
              <p className="text-heading">
                처음 한 번만 가입한 이메일을 확인할게요.
              </p>
              <p className="text-ink-soft">
                {codeTimer.expired
                  ? '코드를 쓸 수 있는 시간이 지났어요. 코드를 다시 받아 주세요.'
                  : `${resend.isSuccess ? '인증 코드를 다시 보냈어요.' : '가입한 이메일로 인증 코드를 보냈어요.'} 메일이 안 보이면 스팸함도 확인해 주세요.`}
              </p>
            </div>
            <FormRow label="인증 코드" htmlFor="login-email-code">
              <EmailCodeInput
                id="login-email-code"
                remaining={codeTimer.running ? codeTimer.remaining : null}
                required
                placeholder="메일로 받은 6자리 숫자"
                value={emailCode}
                onChange={(e) => {
                  setEmailCode(e.target.value.replace(/\D/g, ''));
                  clearError();
                }}
              />
              <button
                type="button"
                onClick={() => {
                  if (resend.isPending || resendTimer.remaining > 0) return;
                  resend.mutate({ email: email.trim(), password });
                }}
                disabled={resend.isPending || resendTimer.remaining > 0}
                className="self-end text-caption font-medium text-ink-soft underline-offset-4 hover:text-primary hover:underline disabled:text-ink-muted"
              >
                {resend.isPending
                  ? '보내는 중…'
                  : resendTimer.remaining > 0
                    ? `코드 다시 받기 ${formatCountdown(resendTimer.remaining)}`
                    : '코드 다시 받기'}
              </button>
              <span role="status" className="sr-only">
                {resend.isPending ? '인증 코드를 보내고 있어요' : ''}
              </span>
            </FormRow>
            <ErrorText error={resend.error} />
          </>
        )}
        <ErrorText error={mutation.error} />
        <Button
          type="submit"
          size="lg"
          className="mt-2"
          disabled={
            mutation.isPending ||
            (verifying && (emailCode.length !== 6 || codeTimer.expired))
          }
        >
          {mutation.isPending
            ? '확인 중…'
            : verifying
              ? '확인하고 로그인'
              : '로그인'}
        </Button>
        <SocialLoginButtons returnTo={from} divider="before" />
        <p className="text-body text-ink-soft">
          아직 계정이 없나요?{' '}
          <Link
            to="/signup"
            // 가입하고 로그인하면 원래 가려던 화면으로 이어지게 넘겨준다
            state={{ from }}
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            회원가입
          </Link>
        </p>
      </form>
    </AuthCard>
  );
}

export default LoginPage;
