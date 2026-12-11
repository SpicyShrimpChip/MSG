import {
  CircleAlert,
  CircleCheck,
  CircleHelp,
  CircleX,
  Clock,
  type LucideIcon,
} from 'lucide-react';
import {
  AiNote,
  Card,
  Chip,
  Disclosure,
  Notice,
  SourceQuote,
  VerificationBadge,
} from '@/components';
import { QUESTION_TYPE_LABELS } from '@/constants';
import type { QuizQuestion, QuizResultItem, RubricLevel } from '@/types';
import { useMockData } from '@/store';
import { BLOOM_LABEL, SOURCE_CHECK_LABEL, cn } from '@/utils';

const LEVEL_LABEL: Record<RubricLevel, string> = {
  met: '충족',
  partial: '부분 충족',
  not_met: '미충족',
};

const METHOD_LABEL = {
  code: '정답과 비교해 자동 채점',
  match: '인정하는 답과 비교해 자동 채점',
  ai: 'AI가 기준별로 판단하고, 점수는 정해진 규칙으로 합산',
} as const;

// 체험 모드는 AI 없이 브라우저에서 정해 둔 답·핵심 낱말로 채점한다 (mocks/quizzes.ts)
function demoMethodLabel(item: QuizResultItem) {
  if (item.type === 'essay') return '핵심 낱말 확인 (체험용 자동 채점)';
  return item.type === 'short_answer'
    ? '인정하는 답과 비교 (체험용 자동 채점)'
    : '정답과 비교 (체험용 자동 채점)';
}

// 문제 하나의 채점 상태 표시. 색만으로 알리지 않도록 아이콘·글자를 함께 쓴다
function statusBadge(item: QuizResultItem): {
  label: string;
  icon: LucideIcon;
  className: string;
} {
  if (item.gradingStatus === 'pending')
    return {
      label: '채점 대기',
      icon: Clock,
      className: 'bg-surface-muted text-ink-soft',
    };
  if (item.gradingStatus === 'needs_review')
    return {
      label: '확인 필요',
      icon: CircleHelp,
      className: 'bg-surface-muted text-ink-soft',
    };
  if (item.correct)
    return {
      label: item.type === 'essay' ? '만점' : '맞힘',
      icon: CircleCheck,
      className: 'bg-strength-soft text-strength',
    };
  if (item.score > 0)
    return {
      label: '부분 점수',
      icon: CircleAlert,
      className: 'bg-weakness-soft text-weakness',
    };
  return {
    label: '틀림',
    icon: CircleX,
    className: 'bg-weakness-soft text-weakness',
  };
}

type RubricRow = QuizResultItem['rubric'][number];

// 평가 기준 한 줄의 칸 글자. 넓은 화면의 표와 휴대폰의 카드가 같은 글자를 쓴다
const levelText = (row: RubricRow) =>
  row.level ? LEVEL_LABEL[row.level] : '의견 갈림';
const earnedText = (row: RubricRow) =>
  `${row.earned === null ? '-' : row.earned}/${row.points}`;
const opinionText = (row: RubricRow) =>
  row.judgedCount === 1
    ? 'AI 하나가 판단'
    : row.judgedCount > 0
      ? `${row.judgedCount}개 중 ${row.agreeCount}개 같음`
      : '-';

interface QuestionResultCardProps {
  index: number;
  question: QuizQuestion;
  item: QuizResultItem;
}

// 문제별 결과. 점수·채점 상태는 서버 코드가 정한 값(먹색), ai로 시작하는 글만 보라색 AI 상자
function QuestionResultCard({
  index,
  question,
  item,
}: QuestionResultCardProps) {
  const mockData = useMockData();
  const badge = statusBadge(item);
  const Icon = badge.icon;
  // AI가 판단하지 않은 기준(체험 모드 예시 채점)은 다수 의견이 아니다
  const levelHeader =
    item.gradingMethod !== 'ai'
      ? '판단'
      : item.aiJudgedCount === 1
        ? '판단 (AI 하나)'
        : '판단 (여러 AI 중 많은 쪽)';
  return (
    <Card as="li" className="flex flex-col gap-3 p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="font-semibold text-heading">
          {/* 문제 형식은 퀴즈 풀기 화면처럼 대괄호 없이 문제 위 작은 글자로 */}
          <span className="mb-1 block text-caption font-medium text-ink-muted">
            {QUESTION_TYPE_LABELS[item.type]}
          </span>
          <span className="mr-1.5 text-ink-muted">{index + 1}.</span>
          {question.text}
        </p>
        <span
          className={cn(
            'inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-caption font-medium',
            badge.className,
          )}
        >
          <Icon size={14} aria-hidden="true" />
          {badge.label}
          {item.gradingStatus === 'graded' &&
            item.maxScore > 1 &&
            ` ${item.score}/${item.maxScore}점`}
        </span>
      </div>

      {question.scenario && (
        <p className="rounded-xl bg-surface-muted px-4 py-3 text-caption leading-relaxed text-ink-soft">
          <span className="font-semibold text-heading">업무 상황 </span>
          {question.scenario}
          {question.role && ` (내 역할: ${question.role})`}
        </p>
      )}

      <dl className="grid gap-1 text-body sm:grid-cols-[auto_1fr] sm:gap-x-4">
        <dt className="text-ink-muted">내 답</dt>
        <dd className="whitespace-pre-line text-ink">
          {item.type === 'multiple_choice'
            ? (question.choices[item.choiceIndex] ?? '고르지 않음')
            : (item.textAnswer ?? '쓰지 않음')}
        </dd>
        {item.type === 'multiple_choice' &&
          !item.correct &&
          item.correctChoiceIndex !== null && (
            <>
              <dt className="text-ink-muted">정답</dt>
              <dd className="font-medium text-heading">
                {question.choices[item.correctChoiceIndex]}
              </dd>
            </>
          )}
        {item.type === 'short_answer' && item.acceptedAnswers.length > 0 && (
          <>
            <dt className="text-ink-muted">인정하는 답</dt>
            <dd className="font-medium text-heading">
              {item.acceptedAnswers.join(', ')}
            </dd>
          </>
        )}
        {/* 채점 방법은 AI가 판단한 서술형처럼 결과를 다르게 읽어야 할 때만 보인다(정답 비교는 줄만 늘린다) */}
        {item.gradingMethod === 'ai' && (
          <>
            <dt className="text-ink-muted">채점</dt>
            <dd className="text-ink-soft">
              {mockData
                ? demoMethodLabel(item)
                : METHOD_LABEL[item.gradingMethod]}
              {!mockData &&
                item.aiCalledCount > 0 &&
                (item.aiJudgedCount === 1
                  ? ' · AI 하나만 채점했어요'
                  : ` · 모델 ${item.aiCalledCount}개 중 ${item.aiJudgedCount}개가 판단`)}
            </dd>
          </>
        )}
      </dl>

      {item.gradingMessage && (
        <Notice icon={CircleHelp} size="caption">
          {item.gradingMessage}
        </Notice>
      )}

      {item.rubric.length > 0 && (
        <div>
          <h3
            id={`rubric-${item.questionId}`}
            className="mb-2 text-body font-semibold text-heading"
          >
            평가 기준별 결과
          </h3>
          {/* 휴대폰 폭에서는 표 대신 기준마다 작은 카드로 쌓는다 (표 안 가로 스크롤 없이) */}
          <ul
            aria-labelledby={`rubric-${item.questionId}`}
            className="flex flex-col gap-2 sm:hidden"
          >
            {item.rubric.map((row) => (
              <li
                key={row.criterion}
                className="flex flex-col gap-1.5 rounded-xl border border-line p-3 text-caption"
              >
                <p className="text-body font-medium text-heading">
                  {row.criterion}
                </p>
                <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1">
                  <dt className="text-ink-muted">{levelHeader}</dt>
                  <dd className="text-ink">{levelText(row)}</dd>
                  <dt className="text-ink-muted">점수</dt>
                  <dd className="font-semibold text-primary">
                    {earnedText(row)}
                  </dd>
                  <dt className="text-ink-muted">모델 의견</dt>
                  <dd className="text-ink-soft">{opinionText(row)}</dd>
                </dl>
              </li>
            ))}
          </ul>
          <table
            aria-labelledby={`rubric-${item.questionId}`}
            className="w-full text-left text-caption max-sm:hidden"
          >
            <thead className="bg-surface-muted text-ink-soft">
              <tr>
                <th className="px-3 py-2 font-medium">기준</th>
                <th className="px-3 py-2 font-medium">{levelHeader}</th>
                <th className="px-3 py-2 font-medium">점수</th>
                <th className="px-3 py-2 font-medium">모델 의견</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {item.rubric.map((row) => (
                <tr key={row.criterion}>
                  <td className="px-3 py-2 text-heading">{row.criterion}</td>
                  <td className="px-3 py-2 text-ink">{levelText(row)}</td>
                  <td className="px-3 py-2 font-semibold text-primary">
                    {earnedText(row)}
                  </td>
                  <td className="px-3 py-2 text-ink-soft">
                    {opinionText(row)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {item.rubric.some((row) => row.aiReason) && (
            <div className="mt-3">
              <AiNote title="기준별 판단 근거">
                <ul className="flex flex-col gap-1">
                  {item.rubric
                    .filter((row) => row.aiReason)
                    .map((row) => (
                      <li key={row.criterion}>
                        <span className="font-semibold">{row.criterion}: </span>
                        {row.aiReason}
                      </li>
                    ))}
                </ul>
              </AiNote>
            </div>
          )}
        </div>
      )}

      {item.aiFeedback && (
        <AiNote title="답변 피드백">
          <dl className="grid gap-1 sm:grid-cols-[auto_1fr] sm:gap-x-4">
            {(
              [
                ['잘한 부분', item.aiFeedback.strengths],
                ['빠뜨린 부분', item.aiFeedback.missing],
                ['개선할 점', item.aiFeedback.improvements],
                ['실무에서 더 고려할 점', item.aiFeedback.practical],
              ] as const
            )
              .filter(([, text]) => text)
              .map(([label, text]) => (
                <div key={label} className="contents">
                  <dt className="font-semibold">{label}</dt>
                  <dd>{text}</dd>
                </div>
              ))}
          </dl>
        </AiNote>
      )}

      {item.aiModelAnswer && (
        <AiNote title="참고 모범 답안">
          <p className="whitespace-pre-line">{item.aiModelAnswer}</p>
          <p className="mt-2 text-caption text-ink-soft">
            여러 타당한 답이 있을 수 있어요. 표현이 달라도 평가 기준을 채우면
            점수를 받아요.
          </p>
        </AiNote>
      )}

      {item.concepts.length > 0 && (
        <p className="flex flex-wrap items-center gap-1.5 text-caption text-ink-muted">
          관련 개념
          {item.concepts.map((concept) => (
            <Chip key={concept.conceptId}>{concept.name}</Chip>
          ))}
        </p>
      )}
      {item.aiExplanation && <AiNote title="해설">{item.aiExplanation}</AiNote>}

      {/* 내 답·정답·해설은 늘 보이고, 출제 목표·자료 근거는 접어 둔다(PDF 인쇄에서는 펼침) */}
      {(item.bloomLevel || item.aiObjective || item.source) && (
        <Disclosure label="출제 목표와 자료 근거 보기" printOpen>
          <div className="flex flex-col gap-3">
            {item.bloomLevel && (
              <p className="text-caption text-ink-soft">
                <span className="font-semibold text-heading">평가 수준 </span>
                {BLOOM_LABEL[item.bloomLevel]}{' '}
                <span className="text-ink-muted">(AI가 정한 수준)</span>
              </p>
            )}
            {item.aiObjective && (
              <AiNote title="출제 목표">{item.aiObjective}</AiNote>
            )}

            {item.source && (
              <div className="flex flex-col gap-2 rounded-xl border border-line p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-caption font-semibold text-heading">
                    자료 근거
                  </p>
                  <VerificationBadge
                    status={item.source.check}
                    label={SOURCE_CHECK_LABEL[item.source.check]}
                  />
                  {item.source.answerInSource !== null && (
                    <Chip>
                      {item.source.answerInSource
                        ? '정답 표현이 근거 부분에 있음'
                        : '정답 표현이 근거 부분에 없음'}
                    </Chip>
                  )}
                </div>
                {item.source.quote && (
                  <SourceQuote
                    quote={item.source.quote}
                    location={item.source.location}
                  />
                )}
                {item.source.note && (
                  <p className="text-caption text-ink-soft">
                    {item.source.note}
                  </p>
                )}
                <p className="text-caption text-ink-muted">
                  근거 문장이 자료 원문에 있는지만 자동으로 확인했어요.
                  정답·해설이 자료와 맞는지는 원문과 함께 직접 확인해 주세요.
                </p>
              </div>
            )}
          </div>
        </Disclosure>
      )}
    </Card>
  );
}

export default QuestionResultCard;
