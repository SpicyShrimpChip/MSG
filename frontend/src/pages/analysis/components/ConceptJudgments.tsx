import { AiNote } from '@/components';
import type {
  ConceptJudgment,
  ConceptResult,
  JudgmentEvidence,
  ModelRun,
} from '@/types';
import {
  BEHAVIOR_LABEL,
  PROVIDER_LABEL,
  UNDERSTANDING_LABEL,
  behaviorSignal,
  cn,
  describeComparison,
} from '@/utils';
import { UnderstandingBadge } from './UnderstandingBadge';

const EVIDENCE_KIND_LABEL: Record<JudgmentEvidence['kind'], string> = {
  user_explanation: '내 설명',
  user_solution: '내 풀이',
  user_question: '내 질문',
  ai_explanation: 'AI 답변',
};

function JudgmentCard({ judgment }: { judgment: ConceptJudgment }) {
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-line p-4 max-sm:rounded-none max-sm:border-x-0 max-sm:border-b-0 max-sm:px-0 max-sm:pb-0">
      <div className="flex break-inside-avoid items-center justify-between gap-2 print:-mb-24 print:pb-24">
        <p className="font-semibold text-heading">
          {PROVIDER_LABEL[judgment.provider]}의 판단
          {judgment.model && (
            <span className="ml-1.5 text-caption font-medium text-ink-muted">
              {judgment.model}
            </span>
          )}
        </p>
        <UnderstandingBadge status={judgment.status} />
      </div>

      {/* 서버가 근거를 확인하고 판단을 바꾼 경우: 코드가 정한 값이라 AI 상자가 아닌 회색 안내로 */}
      {judgment.adjustedReason && (
        <p className="break-inside-avoid rounded-lg bg-surface-muted px-3 py-2 text-caption text-ink-soft">
          모델은 '{UNDERSTANDING_LABEL[judgment.reportedStatus]}'로 냈지만,{' '}
          {judgment.adjustedReason}
        </p>
      )}

      {judgment.aiReason && (
        <AiNote title="이렇게 판단한 이유">{judgment.aiReason}</AiNote>
      )}
      {judgment.aiNeedsCheck && (
        <AiNote title="확인해 볼 점">{judgment.aiNeedsCheck}</AiNote>
      )}
      {judgment.aiMisconception && (
        <AiNote title="오개념 후보 (확정 아님, 확인 퀴즈로 확인)">
          {judgment.aiMisconception}
        </AiNote>
      )}

      {judgment.evidence.length > 0 ? (
        <div className="flex flex-col gap-2">
          <p className="break-inside-avoid text-caption font-semibold text-ink-soft print:-mb-16 print:pb-16">
            근거 메시지 {judgment.evidence.length}개
          </p>
          <ul className="flex flex-col gap-1.5">
            {judgment.evidence.map((item) => (
              <li
                key={item.messageId}
                className="flex break-inside-avoid flex-col gap-1 rounded-lg bg-surface-muted px-3 py-2.5"
              >
                <span className="flex flex-wrap items-center gap-1.5 text-caption font-semibold text-ink-soft">
                  {EVIDENCE_KIND_LABEL[item.kind]} · {item.conversationTitle}
                  {item.behavior && (
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 font-medium',
                        behaviorSignal(item.behavior) === 'positive' &&
                          'bg-strength-soft text-strength',
                        behaviorSignal(item.behavior) === 'negative' &&
                          'bg-weakness-soft text-weakness',
                        behaviorSignal(item.behavior) === 'neutral' &&
                          'border border-dashed border-line-strong',
                      )}
                    >
                      대화에서: {BEHAVIOR_LABEL[item.behavior]}
                      {behaviorSignal(item.behavior) === 'neutral' &&
                        ' (판단에 쓰지 않음)'}
                    </span>
                  )}
                </span>
                <span className="text-body leading-relaxed break-words text-ink">
                  "{item.excerpt}"
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-caption text-ink-muted">
          근거로 든 메시지가 없어요.
        </p>
      )}
    </li>
  );
}

// 한 개념에 대한 모델별 판단과 근거. 이번 분석에 참여하지 않은 모델도 숨기지 않는다
function ConceptJudgments({
  concept,
  models,
}: {
  concept: ConceptResult;
  models: ModelRun[];
}) {
  const judged = new Set(concept.judgments.map((item) => item.provider));
  const absent = models.filter((model) => !judged.has(model.provider));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex break-inside-avoid flex-col gap-1 print:-mb-24 print:pb-24">
        <h3 className="font-semibold text-heading">모델별 판단</h3>
        <p className="text-caption text-ink-muted">
          {describeComparison(concept.comparison)}
        </p>
      </div>
      <ul className="flex flex-col gap-3">
        {concept.judgments.map((judgment) => (
          <JudgmentCard key={judgment.provider} judgment={judgment} />
        ))}
        {absent.map((model) => (
          <li
            key={model.provider}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-line-strong px-4 py-3 text-body text-ink-muted"
          >
            <span className="font-semibold">
              {PROVIDER_LABEL[model.provider]}
            </span>
            <span>
              {model.status === 'not_configured'
                ? '연결 안 됨 · 이번 분석에 참여하지 않았어요'
                : '이 개념은 판단하지 않았어요'}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default ConceptJudgments;
