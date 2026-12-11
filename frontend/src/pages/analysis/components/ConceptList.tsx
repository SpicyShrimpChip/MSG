import { ChevronDown } from 'lucide-react';
import { AiBadge, Chip, Disclosure } from '@/components';
import type { ConceptResult, ModelRun } from '@/types';
import {
  FEEDBACK_LABEL,
  PROVIDER_LABEL,
  cn,
  describeComparison,
  verdictMarkLabel,
} from '@/utils';
import ConceptFeedbackBox from './ConceptFeedbackBox';
import ConceptJudgments from './ConceptJudgments';
import ConceptVerificationBox from './ConceptVerificationBox';
import MasteryEvidence from './MasteryEvidence';
import MasteryMeter from './MasteryMeter';
import Panel from './Panel';
import { ModelVerdictMark } from './UnderstandingBadge';

// 목록의 한 줄로 내려갈 때 쓰는 id (개념 이름에는 띄어쓰기·괄호가 있어 순번으로 만든다)
const conceptRowId = (index: number) => `concept-row-${index + 1}`;

// 모델들이 권한 공부 방법 (처음 나온 것 하나). 없으면 null
function firstActivity(concept: ConceptResult): string | null {
  return (
    concept.judgments.find((item) => item.aiRecommendedActivity)
      ?.aiRecommendedActivity ?? null
  );
}

interface ConceptRowProps {
  index: number;
  concept: ConceptResult;
  models: ModelRun[];
  courseId: number;
  runId: number;
  open: boolean;
  onToggle: () => void;
}

// 개념 한 줄: 순서·이름·숙련도·모델마다의 판단. 누르면 아래로 근거와 모델별 판단이 펼쳐진다
function ConceptRow({
  index,
  concept,
  models,
  courseId,
  runId,
  open,
  onToggle,
}: ConceptRowProps) {
  const rowId = conceptRowId(index);
  const bodyId = `${rowId}-body`;
  const activity = firstActivity(concept);

  return (
    <li
      id={rowId}
      className={cn(
        // 인쇄에서는 휴대폰처럼 윗줄만 남긴다(영역 카드·모델 카드와 테두리가 세 겹으로 겹치지 않게).
        // 개념 하나가 한 쪽보다 길어 통째로 넘기지 않고, 안의 작은 상자마다 잘리지 않게 한다
        'rounded-2xl border bg-surface-raised transition-colors max-sm:rounded-none max-sm:border-x-0 max-sm:border-b-0 max-sm:bg-transparent print:rounded-none print:border-x-0 print:border-b-0 print:bg-transparent',
        open ? 'border-primary' : 'border-line',
      )}
    >
      {/* 인쇄에서 개념 이름이 쪽 맨 아래에 혼자 남지 않게, 아래 여백(16rem)을 함께 들어갈 자리로 잡고
          같은 만큼 음수 여백으로 되돌린다. 자리가 모자라면 이름째 다음 쪽으로 넘어간다 */}
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={bodyId}
        className="grid w-full break-inside-avoid grid-cols-[2rem_minmax(0,1fr)_1.25rem] items-center gap-x-3 gap-y-2.5 px-0 py-4 text-left sm:px-4 lg:grid-cols-[2rem_minmax(0,1.6fr)_minmax(0,1fr)_auto_1.25rem] lg:gap-x-6 lg:px-5 print:-mb-64 print:px-0 print:pb-64"
      >
        <span
          className="flex size-7 items-center justify-center rounded-full bg-primary text-caption font-semibold text-on-primary"
          aria-hidden="true"
        >
          {index + 1}
        </span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-lg font-semibold text-heading">
              <span className="sr-only">공부 순서 {index + 1}번째. </span>
              {concept.concept}
            </span>
            {concept.feedback && (
              <Chip>{FEEDBACK_LABEL[concept.feedback.feedback]}</Chip>
            )}
          </span>
          <span className="text-body text-ink-soft">
            {describeComparison(concept.comparison)}
          </span>
        </span>
        <ChevronDown
          size={20}
          aria-hidden="true"
          className={cn(
            'col-start-3 row-start-1 text-ink-soft transition-transform lg:col-start-5 print:hidden',
            open && 'rotate-180',
          )}
        />
        {/* 좁은 화면에서는 둘째 줄로 내려간다. 휴대폰에서는 번호 칸까지 써서 카드 폭 전체로 */}
        <span className="col-span-3 col-start-1 sm:col-span-2 sm:col-start-2 lg:col-span-1 lg:col-start-3 lg:row-start-1">
          {concept.mastery ? (
            <MasteryMeter level={concept.mastery.level} size="lg" fill />
          ) : (
            <span className="text-caption text-ink-muted">숙련도 계산 전</span>
          )}
        </span>
        {/* 휴대폰에서는 모델 칸을 카드 폭에 맞춰 같은 너비로 나눈다(고정 너비면 오른쪽이 비어 깨져 보인다) */}
        <span className="col-span-3 col-start-1 grid auto-cols-fr grid-flow-col gap-1.5 sm:col-span-2 sm:col-start-2 sm:flex lg:col-span-1 lg:col-start-4 lg:row-start-1">
          <span className="sr-only">모델별 판단 </span>
          {models.map((model) => {
            const judgment = concept.judgments.find(
              (item) => item.provider === model.provider,
            );
            const status = judgment?.status ?? null;
            return (
              <ModelVerdictMark
                key={model.provider}
                provider={PROVIDER_LABEL[model.provider]}
                status={status}
                label={verdictMarkLabel(status, model.status)}
              />
            );
          })}
        </span>
      </button>

      {/* 근거는 늘 그려 두고 접힌 동안 숨긴다. 인쇄(PDF로 받기)에서는 접혀 있어도 펼쳐 판단 근거가 빠지지 않게 한다 */}
      <div
        id={bodyId}
        className={cn(
          'grid gap-5 border-t border-line px-0 py-4 sm:gap-6 sm:px-4 sm:py-5 lg:grid-cols-2 lg:px-5 print:grid-cols-2 print:border-t-0 print:px-0',
          !open && 'hidden print:grid',
        )}
      >
        {/* 왼쪽: 코드가 계산한 값(숙련도 근거·변화) */}
        <div className="flex min-w-0 flex-col gap-4">
          <ConceptVerificationBox courseId={courseId} concept={concept} />
          {concept.mastery ? (
            <MasteryEvidence
              courseId={courseId}
              concept={concept.concept}
              mastery={concept.mastery}
            />
          ) : (
            <p className="text-body text-ink-soft">
              아직 이 개념의 숙련도를 계산하지 않았어요. 퀴즈를 풀거나 대화를
              분석하면 단계가 나와요.
            </p>
          )}
          {/* 내 의견 남기기는 누르는 칸이라 종이에는 찍지 않는다 */}
          <div className="print:hidden">
            <ConceptFeedbackBox
              courseId={courseId}
              runId={runId}
              concept={concept}
            />
          </div>
        </div>
        {/* 오른쪽: 모델들의 판단과 이유(AI) */}
        <div className="flex min-w-0 flex-col gap-4">
          {activity && (
            <p className="flex flex-wrap items-center gap-1.5 rounded-xl border border-ai-border bg-ai-soft px-4 py-3 text-body text-ai">
              <AiBadge />
              이렇게 공부해 보세요: {activity}
            </p>
          )}
          <ConceptJudgments concept={concept} models={models} />
        </div>
      </div>
    </li>
  );
}

interface ConceptListProps {
  // 추천 학습 순서대로 정렬된 개념
  concepts: ConceptResult[];
  models: ModelRun[];
  courseId: number;
  runId: number;
  openConcepts: ReadonlySet<string>;
  onToggle: (concept: string) => void;
  layoutReason?: string | null;
}

// 공부할 순서대로 본 개념 목록. 예전의 개념 표·개념 상세·추천 학습 순서를 한 목록으로 합쳤다.
// 순서는 서버 규칙(studyOrder), 숙련도는 코드 계산(먹색·단계 색), 모델별 이유·추천 공부 방법만 AI(보라)
function ConceptList({
  concepts,
  models,
  courseId,
  runId,
  openConcepts,
  onToggle,
  layoutReason,
}: ConceptListProps) {
  return (
    <Panel
      title="공부할 순서대로 본 개념"
      description="줄을 누르면 그렇게 판단한 근거가 펼쳐져요."
      layoutReason={layoutReason}
      splitInPrint
    >
      <Disclosure label="순서는 어떻게 정하나요?" printOpen className="mb-4">
        <p className="text-caption leading-relaxed text-ink-soft">
          더 공부하겠다고 고른 개념이 먼저예요. 숙련도가 나온 개념은 보완 필요,
          보통 순이고 강점은 맨 뒤예요. 숙련도가 아직 근거 부족이면 AI 판단(이해
          부족, 부분 이해, 의견이 갈린 개념, 근거 부족, 이해) 순으로 놓아요.
          'GPT 판단'처럼 이름이 붙은 칸은 AI마다의 판단이고, 숙련도는 퀴즈와
          대화 판단을 정해진 규칙으로 계산한 단계예요.
        </p>
      </Disclosure>
      {concepts.length === 0 ? (
        <p className="text-body text-ink-soft">
          이 과목 키워드로 판단한 개념이 없어요.
        </p>
      ) : (
        <ol className="flex flex-col gap-3 max-sm:gap-0">
          {concepts.map((concept, index) => (
            <ConceptRow
              key={concept.concept}
              index={index}
              concept={concept}
              models={models}
              courseId={courseId}
              runId={runId}
              open={openConcepts.has(concept.concept)}
              onToggle={() => onToggle(concept.concept)}
            />
          ))}
        </ol>
      )}
    </Panel>
  );
}

export default ConceptList;
