import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { ExpectedSeconds } from '@/components';
import { Lock } from 'lucide-react';
import {
  AiWaitingStatus,
  Button,
  Card,
  Checkbox,
  ErrorText,
  Notice,
  TEXT_LINK_CLASS,
} from '@/components';
import { MYPAGE_QUIZ_CONSENT_HINT } from '@/utils';

// 막힌 이유. AI 퀴즈 처리 동의가 없어 막혔으면 "마이페이지"를 그 동의 칸으로 가는 링크로 그린다
function BlockedReason({ reason }: { reason: string }) {
  if (!reason.endsWith(MYPAGE_QUIZ_CONSENT_HINT)) return reason;
  return (
    <>
      {reason.slice(0, -MYPAGE_QUIZ_CONSENT_HINT.length)}
      <Link to="/mypage#mypage-ai-quiz-consent" className={TEXT_LINK_CLASS}>
        마이페이지
      </Link>
      {MYPAGE_QUIZ_CONSENT_HINT.slice('마이페이지'.length)}
    </>
  );
}

interface MaterialAiSendCardProps {
  title: string;
  // 무엇을 얼마나 외부 AI로 보내는지 (자물쇠 안내 상자)
  notice: ReactNode;
  // 막힌 이유가 있으면 체크 칸 대신 이유만 보여 주고 버튼을 막는다 (utils/material.ts)
  blockedReason: string | null;
  confirmed: boolean;
  onConfirmedChange: (checked: boolean) => void;
  confirmLabel: ReactNode;
  error: Error | null;
  pending: boolean;
  failed: boolean;
  pendingText: ReactNode;
  // 보통 걸리는 시간(EXPECTED_SECONDS)
  expectedSeconds?: ExpectedSeconds;
  doneText: string;
  // 대기 알림을 새로 그려야 할 때 바꾸는 key (요약은 목적마다)
  waitingKey?: string;
  submitLabel: string;
  onSubmit: () => void;
  // 목업 안내 (목업이 아니면 null)
  mockNote: ReactNode | null;
}

// 자료 상세의 "AI로 본문 보내기" 카드: 핵심 개념 뽑기·요약 만들기가 같이 쓴다.
// 보내기 전에 요청마다 확인 체크를 받고, 막힌 이유가 있으면 체크 칸을 숨긴다
function MaterialAiSendCard({
  title,
  notice,
  blockedReason,
  confirmed,
  onConfirmedChange,
  confirmLabel,
  error,
  pending,
  failed,
  pendingText,
  expectedSeconds,
  doneText,
  waitingKey,
  submitLabel,
  onSubmit,
  mockNote,
}: MaterialAiSendCardProps) {
  return (
    <Card as="section" className="flex flex-col gap-3 p-5">
      <h3 className="text-body font-semibold text-heading">{title}</h3>
      <Notice icon={Lock} size="caption" iconClassName="text-primary">
        {notice}
      </Notice>
      {/* 체험 모드는 버튼 옆 안내(mockNote)가 막힌 이유를 대신한다(두 문장이 겹쳐 보이지 않게) */}
      {blockedReason ? (
        !mockNote && (
          <p className="text-body text-ink-soft">
            <BlockedReason reason={blockedReason} />
          </p>
        )
      ) : (
        <Checkbox checked={confirmed} onChange={onConfirmedChange}>
          {confirmLabel}
        </Checkbox>
      )}
      <ErrorText error={error} />
      <AiWaitingStatus
        key={waitingKey}
        waiting={pending}
        failed={failed}
        doneText={doneText}
        expectedSeconds={expectedSeconds}
      >
        {pendingText}
      </AiWaitingStatus>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          disabled={blockedReason !== null || !confirmed || pending}
          onClick={onSubmit}
        >
          {submitLabel}
        </Button>
        {mockNote && (
          <span className="text-caption text-ink-muted">{mockNote}</span>
        )}
      </div>
    </Card>
  );
}

export default MaterialAiSendCard;
