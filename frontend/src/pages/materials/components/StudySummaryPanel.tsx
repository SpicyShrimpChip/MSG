import { useState } from 'react';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import {
  Download,
  EyeOff,
  FileWarning,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  MATERIALS_QUERY_KEY,
  generateStudySummary,
  getStudySummary,
} from '@/api';
import {
  AiBadge,
  AiWaitingStatus,
  Button,
  EXPECTED_SECONDS,
  Card,
  Chip,
  Disclosure,
  Notice,
  SourceQuote,
  VerificationBadge,
  ToggleChip,
} from '@/components';
import { QUIZ_MODES } from '@/constants';
import { useMe, useQuizAiStatus, useSingleFlightMutation } from '@/hooks';
import { useMockData } from '@/store';
import type {
  StudySummary,
  StudySummaryItem,
  StudySummaryPurpose,
} from '@/types';
import {
  SOURCE_CHECK_LABEL,
  aiQuizBlockedReason,
  cn,
  compactLocations,
  formatDate,
  materialContentBlockedReason,
} from '@/utils';
import MaterialAiSendCard from './MaterialAiSendCard';

// 항목 하나: AI가 쓴 글 + 원문 근거 상태. 글은 모두 AI가 썼으므로 AI 표시를 붙이고(서버가 확인한 것은 인용뿐),
// 자료에 없는 AI 보충 설명은 보라색 상자로 따로 보여 준다.
// 원문과 일치한 항목은 배지를 붙이지 않는다(위 "원문 근거 확인"이 모두 확인했다고 알린다). 일치가 아닐 때만 배지를 붙여 눈에 띄게 한다.
// 인용 상자는 "원문 근거 보기"로 접고, 인쇄할 때도 빼서 짧게 찍는다
function SummaryItemView({ item }: { item: StudySummaryItem }) {
  const supplement = item.basis === 'supplement';
  return (
    <li
      className={cn(
        'flex break-inside-avoid flex-col gap-2 rounded-xl border p-3',
        supplement ? 'border-ai-border bg-ai-soft' : 'border-line',
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        {item.name && <p className="font-semibold text-heading">{item.name}</p>}
        {supplement ? (
          <span className="inline-flex items-center gap-1 text-caption font-semibold text-ai">
            <AiBadge />
            자료에 없는 AI 보충 설명
          </span>
        ) : (
          <>
            {/* AI가 쓴 글에는 늘 AI 표시를 붙인다(색만으로 알리지 않기). "AI 요약" 글자는 빼고 표시만 */}
            <AiBadge />
            {item.check && item.check !== 'verified' && (
              <VerificationBadge
                status={item.check}
                label={SOURCE_CHECK_LABEL[item.check]}
              />
            )}
          </>
        )}
      </div>
      <p className="text-body leading-relaxed text-ink">{item.text}</p>
      {!supplement && item.quote && (
        <Disclosure
          label={`원문 근거 보기${item.location ? ` · ${item.location}` : ''}`}
          className="gap-2"
        >
          <SourceQuote quote={item.quote} location={item.location} />
        </Disclosure>
      )}
      {!supplement && !item.quote && (
        <p className="text-caption text-ink-soft">
          {item.check === 'failed'
            ? 'AI가 든 근거 문장을 자료에서 찾지 못했어요. 자료를 직접 확인해 주세요.'
            : item.check === 'partial'
              ? `AI가 든 근거 문장이 자료와 일부만 일치해요. 자료의 ${item.location ?? '해당 부분'}을 직접 확인해 주세요.`
              : 'AI가 근거 문장을 들지 않아 확인하지 못했어요.'}
        </p>
      )}
    </li>
  );
}

function Section({
  title,
  items,
}: {
  title: string;
  items: StudySummaryItem[];
}) {
  if (items.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h4 className="text-body font-semibold text-heading">{title}</h4>
      <ul className="flex flex-col gap-2">
        {items.map((item) => (
          <SummaryItemView
            key={`${item.name ?? ''}:${item.text}`}
            item={item}
          />
        ))}
      </ul>
    </section>
  );
}

const SELF_CHECK_ID = 'summary-self-check';

// 원문 근거 확인: 평소엔 한 줄, 확인이 필요한 항목이 있을 때만 숫자 칩을 보여 준다.
// 모델·지시문 버전과 "사실성까지 확정한 것은 아님" 설명은 지우지 않고 접어 둔다(판단 근거 투명성)
function VerificationSummary({ summary }: { summary: StudySummary }) {
  const mockData = useMockData();
  const verification = summary.verification;
  const selfCheckCount = summary.content?.selfCheck.length ?? 0;
  if (!verification) return null;
  const sourced =
    verification.verified +
    verification.partial +
    verification.failed +
    verification.insufficient;
  const allVerified = verification.verified === sourced;
  const issues = [
    { label: '일부 일치', count: verification.partial },
    { label: '찾지 못함', count: verification.failed },
    { label: '인용 없음', count: verification.insufficient },
  ].filter((issue) => issue.count > 0);
  return (
    <Card className="flex break-inside-avoid flex-col gap-3 p-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <ShieldCheck size={18} className="text-primary" aria-hidden="true" />
        <p className="text-body font-semibold text-heading">원문 근거 확인</p>
        <p className="text-body text-ink">
          {allVerified
            ? `${verification.verified}개 항목 모두 자료 원문에서 확인했어요`
            : `${sourced}개 항목 중 ${verification.verified}개를 자료 원문에서 확인했어요`}
        </p>
        {issues.map((issue) => (
          <Chip key={issue.label} tone="primary">
            {issue.label} {issue.count}
          </Chip>
        ))}
        {verification.supplement > 0 && (
          <Chip>AI 보충 설명 {verification.supplement}</Chip>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-ink-soft">
        <span>
          보낸 자료{' '}
          {summary.sourceScope.length > 0
            ? compactLocations(summary.sourceScope)
            : '위치 표시 없음'}
          {summary.sourceTruncated && ' (자료가 길어 일부만 보냈어요)'}
        </span>
        {selfCheckCount > 0 && (
          <a
            href={`#${SELF_CHECK_ID}`}
            className="font-medium text-primary hover:underline print:hidden"
          >
            스스로 확인할 질문 {selfCheckCount}개 ↓
          </a>
        )}
      </div>
      <Disclosure label="확인 방법 자세히 보기" className="gap-2">
        <div className="flex flex-col gap-1 text-caption text-ink-soft">
          <p>
            {mockData
              ? '체험 모드의 요약과 확인 결과는 미리 써 둔 예시예요. 실제 서비스에서는 AI가 요약하고, 인용문이 자료 원문에 그대로 있는지 자동으로 확인해요.'
              : '항목마다 AI가 든 인용문이 자료 원문에 그대로 있는지 자동으로 확인했어요. 인용이 원문에 있다는 것만 확인한 것이고, 요약 글 전체가 사실이라는 뜻은 아니에요.'}
          </p>
          <p className={cn('text-ink-muted', mockData && 'hidden')}>
            {summary.generatedBy?.provider.toUpperCase()} ·{' '}
            {summary.promptVersion} ·{' '}
            {summary.createdAt ? formatDate(summary.createdAt) : ''}
            {summary.reused && ' · 저장한 요약을 다시 보여 드려요'}
          </p>
        </div>
      </Disclosure>
    </Card>
  );
}

// 스스로 확인해 보기: 요약을 다 읽은 뒤 푸는 질문이라 맨 끝에 두되, 다른 칸과 구분되는 칸으로 크게 보여 준다.
// 힌트는 생각해 볼 틈을 주려고 접어 두고, 인쇄할 때는 펼쳐 찍는다
function SelfCheckSection({
  items,
}: {
  items: { question: string; hint: string | null }[];
}) {
  if (items.length === 0) return null;
  return (
    <section
      id={SELF_CHECK_ID}
      aria-labelledby={`${SELF_CHECK_ID}-title`}
      className="flex scroll-mt-28 flex-col gap-3 rounded-2xl bg-surface-muted p-4 sm:p-5"
    >
      <h4
        id={`${SELF_CHECK_ID}-title`}
        className="text-lg font-semibold text-heading"
      >
        스스로 확인해 보기
      </h4>
      <p className="text-caption text-ink-soft">
        요약을 읽은 뒤 답을 떠올려 보세요. 채점하지 않는 혼자 점검용 질문이에요.
      </p>
      <ol className="flex flex-col gap-2">
        {items.map((item, index) => (
          <li
            key={item.question}
            className="flex break-inside-avoid flex-col gap-2 rounded-xl border border-line bg-surface-raised p-3 sm:p-4"
          >
            <p className="text-body font-medium text-heading">
              <span className="mr-2 text-primary">Q{index + 1}.</span>
              {item.question}
            </p>
            {item.hint && (
              <Disclosure label="힌트 보기" printOpen className="gap-2">
                <p className="text-body text-ink-soft">{item.hint}</p>
              </Disclosure>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

function SummaryView({ summary }: { summary: StudySummary }) {
  const content = summary.content;
  if (!content || !summary.verification) return null;
  return (
    <div className="flex flex-col gap-5">
      {/* 브라우저 인쇄 창에서 "PDF로 저장"을 고르면 요약을 PDF로 받을 수 있다 (상단바·탭·버튼은 인쇄에서 빠진다) */}
      <div className="flex justify-end print:hidden">
        <Button variant="secondary" onClick={() => window.print()}>
          <Download size={16} aria-hidden="true" />
          PDF로 받기
        </Button>
      </div>
      <VerificationSummary summary={summary} />

      {summary.stale && (
        <Notice icon={FileWarning} iconClassName="text-weakness">
          {summary.staleReason}
        </Notice>
      )}

      <Section title="자료 전체 개요" items={[content.overview]} />
      <Section title="핵심 개념과 정의" items={content.concepts} />
      <Section title="중요한 원리" items={content.principles} />
      <Section title="개념 사이 관계" items={content.relations} />
      <Section title="이해를 돕는 예시" items={content.examples} />
      <Section title="혼동하기 쉬운 점" items={content.confusions} />
      <Section title="핵심 정리" items={content.keyPoints} />
      <SelfCheckSection items={content.selfCheck} />
      {summary.sources.length > 0 && (
        <section className="flex flex-col gap-2 print:hidden">
          <h4 className="text-body font-semibold text-heading">원문 출처</h4>
          <div className="flex flex-wrap gap-2">
            {summary.sources.map((source) => (
              <Chip key={source.location}>
                {source.location} · 인용 {source.count}개
              </Chip>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

// 보내기 전에 가린 개인정보: "p. 3 주민등록번호 1곳"처럼 위치와 종류만(가린 글자는 서버도 돌려주지 않는다).
// 오탐이면 사용자가 그 쪽을 보고 알 수 있게, 진짜면 자료에서 지울 수 있게 한다
function MaskedNotice({
  masked,
}: {
  masked: StudySummary['maskedPersonalInfo'];
}) {
  if (!masked || masked.length === 0) return null;
  const places = masked
    .map(
      (item) =>
        `${item.location ? `${item.location} ` : ''}${item.kind} ${item.count}곳`,
    )
    .join(', ');
  return (
    <Notice icon={EyeOff} iconClassName="text-primary">
      개인정보로 보이는 부분을 가리고 AI에 보냈어요: {places}. 가린 부분은
      요약에 쓰이지 않았어요.
    </Notice>
  );
}

// 자료 요약본: 학습 목적별로 저장한 요약을 보여 주고, 없거나 바뀌었으면 만든다.
// 만들기는 자료 본문(서버가 고른 부분)을 외부 AI로 보내므로 운영 설정·AI 퀴즈 처리 동의·이번 요청의 확인이 모두 있어야 한다
function StudySummaryPanel({
  materialId,
  fileName,
}: {
  materialId: number;
  fileName: string;
}) {
  const mockData = useMockData();
  const queryClient = useQueryClient();
  const { data: me } = useMe();
  const { data: ai } = useQuizAiStatus();
  const [purpose, setPurpose] = useState<StudySummaryPurpose>('exam_prep');
  const [confirmed, setConfirmed] = useState(false);
  const queryKey = [...MATERIALS_QUERY_KEY, materialId, 'summary', purpose];
  const { data: summary } = useSuspenseQuery({
    queryKey,
    queryFn: () => getStudySummary(materialId, purpose),
    // 다른 탭이나 목적을 바꿔 다녀온 사이 서버가 만들고 있으면, 끝날 때까지 몇 초마다 다시 읽어 결과를 바로 보여 준다
    refetchInterval: (query) =>
      query.state.data?.status === 'running' ? 4000 : false,
  });

  const mutation = useSingleFlightMutation({
    mutationFn: (regenerate: boolean) =>
      generateStudySummary(materialId, {
        purpose,
        materialContentConsent: true,
        regenerate,
      }),
    onSuccess: (next) => {
      queryClient.setQueryData(queryKey, next);
      setConfirmed(false);
    },
  });

  // 서버가 이미 이 목적의 요약을 만들고 있으면 버튼을 막는다(눌러도 서버가 409로 거절한다)
  const blockedReason =
    summary.status === 'running'
      ? '이 자료의 요약을 만들고 있어요. 끝나면 위에 결과가 나와요.'
      : (materialContentBlockedReason(ai, fileName) ??
        aiQuizBlockedReason(ai, me?.aiQuizConsent, '요약을 만들'));

  const ready = summary.status === 'ready';

  return (
    <div className="flex flex-col gap-4">
      <div
        role="radiogroup"
        aria-label="요약 방향(학습 목적)"
        className="flex flex-wrap gap-2 print:hidden"
      >
        {QUIZ_MODES.map((mode) => (
          <ToggleChip
            key={mode.value}
            role="radio"
            on={purpose === mode.value}
            onClick={() => {
              setPurpose(mode.value);
              setConfirmed(false);
              mutation.reset();
            }}
          >
            {mode.label}
          </ToggleChip>
        ))}
      </div>
      <p className="text-caption text-ink-soft print:hidden">
        {purpose === 'exam_prep' &&
          '시험 범위의 핵심 개념·정의·차이를 앞세워 정리해요.'}
        {purpose === 'self_development' &&
          '기초 설명, 개념 사이 연관, 이해를 돕는 예시를 앞세워 정리해요.'}
        {purpose === 'work' &&
          '실무에서의 의미, 문제 해결 과정, 적용 방향을 앞세워 정리해요.'}
      </p>

      {/* 목적을 바꾸면 새로 그려 다른 목적의 ready를 완료로 읽지 않게 한다 */}
      <AiWaitingStatus
        key={purpose}
        waiting={summary.status === 'running'}
        failed={summary.status !== 'ready'}
        doneText="요약을 다 만들었어요."
        expectedSeconds={EXPECTED_SECONDS.summary}
      >
        이 자료의 요약을 만들고 있어요.
      </AiWaitingStatus>
      {ready && <MaskedNotice masked={summary.maskedPersonalInfo} />}
      {ready ? (
        <SummaryView summary={summary} />
      ) : summary.status === 'running' ? null : (
        <Notice icon={Sparkles} iconClassName="text-primary">
          아직 이 목적으로 만든 요약이 없어요. 아래에서 만들면 항목마다 자료
          원문 근거를 확인해 보여 드려요.
        </Notice>
      )}

      {/* 인쇄(PDF로 받기)에는 요약만 남긴다 */}
      <div className="print:hidden">
        <MaterialAiSendCard
          title={ready ? '요약 다시 만들기' : '요약 만들기'}
          notice={
            <>
              자료가 짧으면 전체를, 길면 핵심 개념이 나오는 부분만 골라 최대
              12,000자를 외부 생성형 AI로 보내요. 이메일·전화번호 같은
              개인정보로 보이는 부분은 가리고 보내고, 어디를 가렸는지 요약 위에
              알려 드려요. 이름·주소·학번처럼 형식으로 찾을 수 없는 정보는
              가리지 못하니 자료에서 직접 지워 주세요. 같은 파일·같은 목적의
              요약은 저장해 두고 다시 써요.
            </>
          }
          blockedReason={blockedReason}
          confirmed={confirmed}
          onConfirmedChange={setConfirmed}
          confirmLabel={
            <>
              이 자료의 본문을 외부 생성형 AI로 보내는 것을 확인했어요. 본인이
              이용 권한이 있는 자료예요.
            </>
          }
          error={mutation.error}
          pending={mutation.isPending}
          failed={mutation.isError}
          pendingText="AI가 요약을 쓰고 서버가 원문 근거를 확인하는 중이에요."
          expectedSeconds={EXPECTED_SECONDS.summary}
          doneText="요약을 다 만들었어요."
          // 목적 버튼은 요청을 reset해 isPending을 끄므로, 목적마다 대기 알림을 새로 그려 끝난 것으로 읽지 않게 한다
          waitingKey={purpose}
          submitLabel={ready && !summary.stale ? '새로 만들기' : '요약 만들기'}
          onSubmit={() => mutation.mutate(ready && !summary.stale)}
          mockNote={
            mockData
              ? '체험 모드에서는 AI를 쓰지 않아요. 요약은 미리 써 둔 예시예요.'
              : null
          }
        />
      </div>
    </div>
  );
}

export default StudySummaryPanel;
