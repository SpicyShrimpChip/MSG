import { useState, type SubmitEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  formatCountdown,
  useCountdown,
  useSingleFlightMutation,
} from '@/hooks';
import { requestPasswordResetCode, resetPassword } from '@/api';
import {
  Button,
  ErrorText,
  FormRow,
  PasswordInput,
  TextInput,
} from '@/components';
import { NO_BACKEND } from '@/store';
import { isPasswordValid } from '@/utils';
import AuthCard from './components/AuthCard';
import EmailCodeInput from './components/EmailCodeInput';
import MockAuthNotice from './components/MockAuthNotice';
import PasswordRules from './components/PasswordRules';

interface PasswordResetLocationState {
  // 로그인 화면에서 넘어올 때 입력해 둔 이메일
  email?: string;
}

// 비밀번호 재설정: 가입한 이메일로 6자리 코드를 받고, 그 코드와 새 비밀번호를 입력한다.
// 바꾸면 모든 기기에서 로그아웃되므로 로그인 화면으로 보내 새 비밀번호로 로그인하게 한다
function PasswordResetPage() {
  const navigate = useNavigate();
  const state = (useLocation().state ?? {}) as PasswordResetLocationState;
  const [email, setEmail] = useState(state.email ?? '');
  // 코드를 보낸 이메일. 있으면 두 번째 단계(코드·새 비밀번호 입력)를 보여 준다
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const mismatch = confirm !== '' && confirm !== password;

  // 보낸 코드의 남은 시간과 다시 받을 수 있을 때까지 남은 시간 (서버가 알려 준 값으로 센다)
  const codeTimer = useCountdown();
  const resendTimer = useCountdown();
  const sendCode = useSingleFlightMutation({
    mutationFn: requestPasswordResetCode,
    onSuccess: (timing, input) => {
      setSentTo(input.email);
      if (timing) {
        codeTimer.start(timing.expiresInSeconds);
        resendTimer.start(timing.resendAfterSeconds);
      } else {
        codeTimer.reset();
        resendTimer.reset();
      }
    },
  });
  const reset = useSingleFlightMutation({
    mutationFn: resetPassword,
    onSuccess: () => {
      navigate('/login', {
        replace: true,
        state: { passwordResetEmail: sentTo },
      });
    },
  });

  const handleSendCode = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (sendCode.isPending) return;
    sendCode.mutate({ email: email.trim() });
  };

  const handleResend = () => {
    if (sendCode.isPending || !sentTo || resendTimer.remaining > 0) return;
    reset.reset();
    sendCode.mutate({ email: sentTo });
  };

  const handleReset = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!sentTo || reset.isPending) return;
    if (!isPasswordValid(password) || password !== confirm) return;
    reset.mutate({
      email: sentTo,
      code: code.trim(),
      newPassword: password,
      newPasswordConfirm: confirm,
    });
  };

  // 다른 이메일로 다시 받기: 첫 단계로 돌아간다
  const changeEmail = () => {
    setSentTo(null);
    setCode('');
    codeTimer.reset();
    resendTimer.reset();
    sendCode.reset();
    reset.reset();
  };

  if (!sentTo) {
    return (
      <AuthCard
        title="비밀번호 재설정"
        description="가입한 이메일로 인증 코드를 보내 드려요"
      >
        <form onSubmit={handleSendCode} className="flex w-full flex-col gap-5">
          {/* 백엔드가 없는 빌드에서만: 계정 기능이 닫혀 있다는 안내와 체험 */}
          {NO_BACKEND && <MockAuthNotice />}
          <FormRow label="이메일" htmlFor="reset-email">
            <TextInput
              id="reset-email"
              type="email"
              autoComplete="email"
              required
              placeholder="name@example.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (sendCode.isError) sendCode.reset();
              }}
            />
          </FormRow>
          <ErrorText error={sendCode.error} />
          <Button
            type="submit"
            size="lg"
            className="mt-2"
            disabled={sendCode.isPending}
          >
            {sendCode.isPending ? '보내는 중…' : '인증 코드 받기'}
          </Button>
          <span role="status" className="sr-only">
            {sendCode.isPending ? '인증 코드를 보내고 있어요' : ''}
          </span>

          <p className="text-body text-ink-soft">
            카카오·Google로 가입했다면 비밀번호 없이 그 버튼으로 로그인해요.{' '}
            <Link
              to="/login"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              로그인으로 돌아가기
            </Link>
          </p>
        </form>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="비밀번호 재설정" description="새 비밀번호를 정해 주세요">
      <form onSubmit={handleReset} className="flex w-full flex-col gap-5">
        <div role="status" className="flex flex-col gap-1 text-body">
          <p className="text-heading">
            <span className="font-semibold">{sentTo}</span>로 가입한 계정이
            있으면 인증 코드를 보냈어요.
          </p>
          <p className="text-ink-soft">
            {codeTimer.expired
              ? '코드를 쓸 수 있는 시간이 지났어요. 코드를 다시 받아 주세요.'
              : '메일이 안 보이면 스팸함도 확인해 주세요. 코드는 한 번만 쓸 수 있어요.'}
          </p>
        </div>
        <FormRow label="인증 코드" htmlFor="reset-code">
          <EmailCodeInput
            id="reset-code"
            remaining={codeTimer.running ? codeTimer.remaining : null}
            required
            placeholder="6자리 숫자"
            value={code}
            onChange={(e) => {
              setCode(e.target.value.replace(/\D/g, ''));
              if (reset.isError) reset.reset();
            }}
          />
        </FormRow>
        <FormRow label="새 비밀번호" htmlFor="reset-password">
          <PasswordInput
            id="reset-password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (reset.isError) reset.reset();
            }}
            aria-describedby="reset-password-rules"
          />
          <PasswordRules id="reset-password-rules" password={password} />
        </FormRow>
        <FormRow
          label="새 비밀번호 확인"
          htmlFor="reset-password-confirm"
          error={mismatch ? '비밀번호가 서로 달라요. 다시 확인해 주세요.' : ''}
        >
          <PasswordInput
            id="reset-password-confirm"
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(e) => {
              setConfirm(e.target.value);
              if (reset.isError) reset.reset();
            }}
            aria-invalid={mismatch ? true : undefined}
            aria-describedby="reset-password-confirm-error"
          />
        </FormRow>
        <ErrorText error={reset.error ?? sendCode.error} />
        <Button
          type="submit"
          size="lg"
          className="mt-2"
          disabled={
            code.length !== 6 ||
            codeTimer.expired ||
            !isPasswordValid(password) ||
            password !== confirm ||
            reset.isPending
          }
        >
          비밀번호 바꾸기
        </Button>
        <p className="text-caption text-ink-muted">
          바꾸면 로그인돼 있던 모든 기기에서 로그아웃돼요.
        </p>
        <div className="flex flex-wrap gap-x-4 gap-y-2 text-body">
          <button
            type="button"
            onClick={handleResend}
            disabled={sendCode.isPending || resendTimer.remaining > 0}
            className="font-medium text-primary underline-offset-4 hover:underline disabled:text-ink-muted"
          >
            {sendCode.isPending
              ? '보내는 중…'
              : resendTimer.remaining > 0
                ? `코드 다시 받기 ${formatCountdown(resendTimer.remaining)}`
                : '코드 다시 받기'}
          </button>
          <span role="status" className="sr-only">
            {sendCode.isPending ? '인증 코드를 보내고 있어요' : ''}
          </span>

          <button
            type="button"
            onClick={changeEmail}
            className="font-medium text-ink-soft underline-offset-4 hover:underline"
          >
            다른 이메일로 받기
          </button>
        </div>
      </form>
    </AuthCard>
  );
}

export default PasswordResetPage;
