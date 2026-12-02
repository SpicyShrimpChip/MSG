import { useState } from 'react';
import { Monitor, X } from 'lucide-react';
import { useDemoStore } from '@/store';

const DISMISSED_KEY = 'msg-phone-hint-dismissed';

function readDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

// 휴대폰 폭에서만 상단바 아래에 한 줄로 보이는 안내. 자료 올리기·대화 가져오기는 파일을 다뤄 컴퓨터가 편하고,
// 복습은 폰으로도 된다고 알린다. 첫 화면을 가리지 않게 창이 아니라 띠로 두고, 닫으면 이 기기에서는 다시 띄우지 않는다.
// 체험 중에는 체험 띠가 이미 맨 위에 있어 겹치지 않게 숨긴다
function PhoneHintBanner() {
  const demoActive = useDemoStore((state) => state.active);
  const [dismissed, setDismissed] = useState(readDismissed);
  if (dismissed || demoActive) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISSED_KEY, '1');
    } catch {
      // 저장할 수 없는 환경이면 이번 방문 동안만 닫는다
    }
  };

  return (
    <div
      role="note"
      className="flex items-start gap-2 border-b border-line bg-surface-muted px-4 py-2.5 text-caption text-ink-soft sm:hidden print:hidden"
    >
      <Monitor
        size={16}
        aria-hidden="true"
        className="mt-0.5 shrink-0 text-primary"
      />
      <p className="min-w-0 flex-1">
        자료 올리기·AI 대화 가져오기는 컴퓨터가 편해요. 요약·퀴즈 복습은
        폰으로도 할 수 있어요.
      </p>
      <button
        type="button"
        onClick={dismiss}
        aria-label="안내 닫기"
        className="-m-2 grid size-9 shrink-0 place-items-center rounded-full text-ink-muted hover:text-heading"
      >
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

export default PhoneHintBanner;
