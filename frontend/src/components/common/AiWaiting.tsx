import { useEffect, useState, type ReactNode } from 'react';
import type { OrbState } from 'thinking-orbs';
import { cn } from '@/utils/cn';
import AiOrb from './AiOrb';
import {
  waitingTimeSpoken,
  waitingTimeText,
  type ExpectedSeconds,
} from './waitingTime';

interface AiWaitingProps {
  // 움직임 모양. 세 모델이 따로 판단하는 분석은 weaving, 그 밖의 AI 작업(만들기·채점)은 connecting
  state?: OrbState;
  // 보통 걸리는 시간(초). 재 본 기능만 넘기고(EXPECTED_SECONDS), 없으면 걸린 시간만 보여 준다
  expectedSeconds?: ExpectedSeconds;
  // 기다림이 시작된 시각. 새로고침해도 서버에서 이어지는 작업(대화 분석)은 서버 시작 시각을 넘긴다. 없으면 이 상자가 나타난 때
  startedAt?: string | number;
  className?: string;
  children: ReactNode;
}

const startTime = (startedAt?: string | number) => {
  const parsed = startedAt === undefined ? NaN : new Date(startedAt).getTime();
  return Number.isNaN(parsed) ? Date.now() : parsed;
};

// AI 응답을 오래(최대 1분 40초) 기다리는 동안 보여 주는 안내 상자: 점 구슬(AiOrb) + 안내 글 + 걸린 시간.
// 금방 끝나는 서버 저장(자료 올리기·학습 완료 등)에는 쓰지 않는다(AI가 일하는 것처럼 보인다). 그때는 Spinner
// live 영역은 이 상자가 아니라 AiWaitingStatus(늘 있는 영역)나 이미 live인 바깥 상자가 맡는다.
// 걸린 시간 숫자는 매초 바뀌어 화면 낭독기가 계속 읽지 않도록 aria-hidden으로 두고, 낭독용 문구는 따로 둔다
function AiWaiting({
  state = 'connecting',
  expectedSeconds,
  startedAt,
  className,
  children,
}: AiWaitingProps) {
  const [start] = useState(() => startTime(startedAt));
  const [elapsed, setElapsed] = useState(() =>
    Math.max(0, (Date.now() - start) / 1000),
  );
  useEffect(() => {
    const id = window.setInterval(
      () => setElapsed(Math.max(0, (Date.now() - start) / 1000)),
      1000,
    );
    return () => window.clearInterval(id);
  }, [start]);

  const spoken = waitingTimeSpoken(elapsed, expectedSeconds);
  return (
    <div
      className={cn(
        'flex items-center gap-3 rounded-xl bg-primary-soft px-4 py-3 text-body text-heading',
        className,
      )}
    >
      <AiOrb state={state} />
      <div className="flex min-w-0 flex-col gap-0.5">
        <p>{children}</p>
        <p
          aria-hidden="true"
          className="text-caption text-ink-muted tabular-nums"
        >
          {waitingTimeText(elapsed, expectedSeconds)}
        </p>
        {spoken && <p className="sr-only">{spoken}</p>}
      </div>
    </div>
  );
}

export default AiWaiting;
