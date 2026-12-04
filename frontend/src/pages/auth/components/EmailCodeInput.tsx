import type { ComponentProps } from 'react';
import { TextInput } from '@/components';
import { formatCountdown } from '@/hooks';
import { cn } from '@/utils';

interface EmailCodeInputProps extends ComponentProps<'input'> {
  // 코드를 쓸 수 있는 남은 초. null이면 타이머를 보여 주지 않는다(남은 시간을 주지 않는 서버)
  remaining: number | null;
}

// 메일로 받은 6자리 인증 코드 입력란. 오른쪽에 남은 시간(9:59)을 보여 준다.
// 남은 시간은 매초 바뀌어 화면 읽기 프로그램에는 읽히지 않게 하고, 시간이 지나면 화면에서 문구로 알린다
function EmailCodeInput({
  remaining,
  className,
  ...props
}: EmailCodeInputProps) {
  return (
    <div className="relative">
      <TextInput
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        maxLength={6}
        {...props}
        className={cn('w-full', remaining !== null && 'pr-16', className)}
      />
      {remaining !== null && (
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute inset-y-0 right-3 flex items-center text-caption font-medium tabular-nums',
            remaining === 0 ? 'text-danger' : 'text-ink-soft',
          )}
        >
          {formatCountdown(remaining)}
        </span>
      )}
    </div>
  );
}

export default EmailCodeInput;
