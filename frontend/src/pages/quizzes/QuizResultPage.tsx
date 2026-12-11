import { useParams } from 'react-router-dom';
import { useQueryClient, useSuspenseQueries } from '@tanstack/react-query';
import { useConceptStudies, useSingleFlightMutation } from '@/hooks';
import { useMockData } from '@/store';
import { BookText, ListChecks, RefreshCw } from 'lucide-react';
import {
  QUIZZES_QUERY_KEY,
  quizQuery,
  quizResultQuery,
  regradeQuiz,
} from '@/api';
import {
  AiLegend,
  AiNote,
  AiWaitingStatus,
  AsyncBoundary,
  Button,
  Card,
  Chip,
  EmptyState,
  Disclosure,
  ErrorText,
  ScoreBar,
  StudyStatusBadge,
  SubPage,
  InfoBox,
} from '@/components';
import {
  QUESTION_TYPE_LABELS,
  SUGGESTION_LABEL,
  quizModeLabel,
} from '@/constants';
import type {
  AssessmentStatus,
  Quiz,
  QuizResult,
  SuggestionKind,
} from '@/types';
import {
  BLOOM_LABEL,
  conceptQuizLink,
  conceptStudyLink,
  describeGrounding,
  formatDate,
} from '@/utils';
import { percentOf } from '@/utils/assessment';
import QuestionResultCard from './components/QuestionResultCard';

// 결과 판단(코드 규칙) 문구. 모드마다 무엇을 판단하는지가 다르다
const STATUS_TITLE: Record<
  'exam_prep' | 'self_development' | 'work' | 'none',
  Record<AssessmentStatus, string>
> = {
  exam_prep: {
    ready: '시험 범위 핵심 개념을 잘 풀었어요',
    not_ready: '복습이 필요한 개념이 있어요',
    needs_check: '판단하기에 근거가 부족해요',
  },
  self_development: {
    ready: '다음 단계로 넘어갈 준비가 된 것으로 보여요',
    not_ready: '다음 단계 전에 보완이 필요해요',
    needs_check: '추가 확인이 필요해요',
  },
  work: {
    ready: '업무 상황에서 평가 기준을 잘 채웠어요',
    not_ready: '평가 기준 중 보완할 부분이 있어요',
    needs_check: '추가 확인이 필요해요',
  },
  none: {
    ready: '잘 풀었어요',
    not_ready: '보완이 필요한 개념이 있어요',
    needs_check: '판단하기에 근거가 부족해요',
  },
};

// 출제 설계(인지 수준)와 자료 근거 요약. 자료를 실제로 읽지 않은 퀴즈는 "자료 기반"으로 표시하지 않는다
function LearningDesign({ quiz, result }: { quiz: Quiz; result: QuizResult }) {
  const design = result.learningDesign;
  if (!design) return null;
  const grounding = describeGrounding(design);
  return (
    <div className="flex flex-col gap-3">
      <p className="flex items-center gap-2 text-body font-semibold text-heading">
        <BookText size={18} className="text-primary" aria-hidden="true" />이
        퀴즈를 만든 방법
      </p>
      {design.bloomTargets.length > 0 && (
        <p className="flex flex-wrap items-center gap-1.5 text-caption text-ink-soft">
          묻고 싶었던 생각의 수준
          {design.bloomTargets.map((level) => (
            <Chip key={level} tone="primary">
              {BLOOM_LABEL[level]}
            </Chip>
          ))}
        </p>
      )}
      {design.materialContentUsed ? (
        <div className="flex flex-col gap-1 text-caption text-ink-soft">
          <p>
            <span className="font-semibold text-heading">자료로 만듦</span> ·
            AI에 보낸 부분: {design.materialScope ?? '위치 표시 없음'}
          </p>
          {grounding && <p>{grounding}</p>}
          {design.missingConcepts.length > 0 && (
            <p>
              자료에서 찾지 못한 개념: {design.missingConcepts.join(', ')} (이
              개념 문제는 자료 밖 내용일 수 있어요)
            </p>
          )}
          <p className="text-ink-muted">
            근거 문장이 원문에 있는지만 확인했어요. 정답·해설 전체가 사실이라는
            뜻은 아니에요.
          </p>
        </div>
      ) : (
        <p className="text-caption text-ink-soft">
          {quiz.materialId
            ? '자료 본문을 읽지 않고 과목 개념으로 만든 퀴즈예요.'
            : '자료 없이 과목 개념으로 만든 퀴즈예요.'}
        </p>
      )}
    </div>
  );
}

// 판단 이유(서버 코드 규칙). 위의 판정 문장과 다시 풀 개념 버튼이 결론이라, 이유는 접힌 "채점 기준" 안에 둔다
function AssessmentReasons({ result }: { result: QuizResult }) {
  return (
    <div className="flex flex-col gap-1">
      <p className="text-body font-semibold text-heading">이렇게 판단했어요</p>
      <ul className="flex list-inside list-disc flex-col gap-1 text-body text-ink">
        {result.assessment.reasons.map((reason) => (
          <li key={reason}>{reason}</li>
        ))}
      </ul>
      <p className="text-caption text-ink-muted">
        AI가 아니라 정해진 규칙으로 판단해요. 문제가 적거나 채점이 덜 끝났으면
        "추가 확인이 필요해요"라고 알려 줘요.
      </p>
    </div>
  );
}

// 다음에 할 일: 다시 풀 개념과 AI가 제안한 다음 개념
function NextSteps({ quiz, result }: { quiz: Quiz; result: QuizResult }) {
  const { assessment } = result;
  const weak = assessment.byConcept.filter((concept) => concept.weak);
  // 준비됐으면 다음 단계·연관 분야를, 아니면 선수 지식을 먼저 보여 준다
  const order: SuggestionKind[] =
    assessment.status === 'ready'
      ? ['next', 'related', 'prerequisite']
      : ['prerequisite', 'next', 'related'];
  const suggestions = [...result.suggestions].sort(
    (a, b) => order.indexOf(a.kind) - order.indexOf(b.kind),
  );
  if (weak.length === 0 && suggestions.length === 0) return null;
  return (
    <Card
      as="section"
      aria-labelledby="quiz-next"
      className="flex flex-col gap-4 p-6"
    >
      <h2 id="quiz-next" className="text-lg font-semibold text-heading">
        다음에 할 일
      </h2>
      {weak.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-body text-ink">
            틀린 개념을 한 번 더 풀어 보세요.
          </p>
          <div className="flex flex-wrap gap-2">
            {weak.map((concept) => (
              <Button
                key={concept.conceptId}
                variant="secondary"
                to={conceptQuizLink(
                  quiz.courseId,
                  concept.name,
                  quiz.mode ?? 'exam_prep',
                )}
              >
                {concept.name} 다시 풀기
              </Button>
            ))}
          </div>
        </div>
      )}

      {suggestions.length > 0 && (
        <AiNote title="다음에 공부할 개념 제안">
          <ul className="flex flex-col gap-1.5">
            {suggestions.map((item) => (
              <li key={`${item.kind}-${item.concept}`}>
                <span className="font-semibold">
                  [{SUGGESTION_LABEL[item.kind]}] {item.concept}
                </span>
                {item.aiReason && ` — ${item.aiReason}`}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-caption text-ink-soft">
            AI가 문제를 만들 때 함께 제안한 개념이에요.
          </p>
        </AiNote>
      )}
    </Card>
  );
}

function Breakdown({ result }: { result: QuizResult }) {
  const { byType, byConcept } = result.assessment;
  return (
    <div className="flex flex-col gap-5">
      <p className="text-body font-semibold text-heading">유형별·개념별 점수</p>
      {byType.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-3">
          {byType.map((type) => (
            <li key={type.type} className="flex flex-col gap-1.5">
              <p className="text-body font-semibold text-heading">
                {QUESTION_TYPE_LABELS[type.type]}{' '}
                <span className="font-medium text-ink-muted">
                  {type.questionCount}문제
                </span>
              </p>
              <ScoreBar value={percentOf(type.score, type.maxScore)} />
              <p className="text-caption text-ink-soft">
                {type.gradedCount > 0
                  ? `${type.score}/${type.maxScore}점 (채점 끝난 ${type.gradedCount}문제)`
                  : '채점이 끝난 문제가 없어요'}
              </p>
            </li>
          ))}
        </ul>
      )}
      {byConcept.length > 0 && (
        <ul className="flex flex-col gap-3">
          {byConcept.map((concept, index) => (
            <li key={concept.conceptId} className="flex flex-col gap-1.5">
              <p className="flex flex-wrap items-center justify-between gap-2 text-body">
                <span className="font-semibold text-heading">
                  {concept.name}
                </span>
                <span className="text-caption text-ink-soft">
                  {concept.questionCount}문제 · {concept.score}/
                  {concept.maxScore}점
                  {concept.pendingCount + concept.reviewCount > 0 &&
                    ` · 대기·확인 ${concept.pendingCount + concept.reviewCount}`}
                  {concept.weak && (
                    <span className="ml-2 font-semibold text-weakness">
                      ! 보완 필요
                    </span>
                  )}
                </span>
              </p>
              <ScoreBar
                value={percentOf(concept.score, concept.maxScore)}
                level={concept.weak ? 'weakness' : 'normal'}
                delay={index * 0.05}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// 개념 확인 퀴즈 결과: 그 개념의 학습 상태(서버 코드 규칙)와 개념·커리큘럼으로 돌아가는 길
function CheckTopicResult({ quiz }: { quiz: Quiz }) {
  const topic = quiz.checkTopic!;
  const { data: studies } = useConceptStudies(topic.materialId);
  const study = studies.find((item) => item.conceptId === topic.topicId);
  return (
    <Card
      as="section"
      aria-label="개념 공부 상태"
      className="flex flex-col gap-3 p-5"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-semibold text-heading">
          ‘{topic.name}’ 학습 상태
        </h2>
        {study && <StudyStatusBadge status={study.status} />}
      </div>
      <p className="text-body text-ink">
        {study
          ? study.reason
          : '이 개념을 자료에서 다시 뽑아 지금은 학습 상태를 찾을 수 없어요.'}
      </p>
      {study?.status === 'review_needed' && (
        <p className="text-body text-ink-soft">
          아래 문제별 결과에서 틀린 부분과 개선 방향을 확인하고, 개념 설명을
          다시 읽은 뒤 "다시 학습 완료"를 눌러 주세요.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button to={conceptStudyLink(topic.materialId, topic.topicId)}>
          {study?.status === 'review_needed'
            ? '개념 다시 학습하기'
            : '개념으로 돌아가기'}
        </Button>
        <Button
          variant="secondary"
          to={`/curriculum?courseId=${quiz.courseId}`}
        >
          커리큘럼으로 돌아가기
        </Button>
      </div>
    </Card>
  );
}

function QuizResultContent({ quizId }: { quizId: number }) {
  const mockData = useMockData();
  const queryClient = useQueryClient();
  const [{ data: quiz }, { data: result }] = useSuspenseQueries({
    queries: [quizQuery(quizId), quizResultQuery(quizId)],
  });
  const regrade = useSingleFlightMutation({
    mutationFn: (submissionId: number) => regradeQuiz(quizId, submissionId),
    onSuccess: (next) => {
      queryClient.setQueryData(quizResultQuery(quizId).queryKey, next);
      void queryClient.invalidateQueries({
        queryKey: QUIZZES_QUERY_KEY,
        exact: true,
      });
    },
  });

  if (!result) {
    return (
      <EmptyState
        icon={<ListChecks size={24} aria-hidden="true" />}
        title="아직 푼 기록이 없어요"
        description="퀴즈를 끝까지 풀면 결과가 여기에 표시돼요."
        action={{ label: '퀴즈 풀기', to: `/quizzes/${quizId}` }}
      />
    );
  }

  const percent = percentOf(result.score, result.maxScore);
  const date = formatDate(result.submittedAt);
  const modeLabel = quizModeLabel(quiz.mode);

  return (
    <div className="flex flex-col gap-6">
      {/* 체험 모드 채점은 실제 AI 판단처럼 보이지 않게 알린다 (대시보드와 같은 판단 근거 투명성) */}
      {mockData && (
        <InfoBox>
          체험 모드 예시예요. 문제·해설은 미리 써 두었고, AI 대신 정해 둔 정답과
          핵심 낱말로 채점했어요.
        </InfoBox>
      )}
      {/* 맨 위에는 결론(판정 한 줄 + 맞힌 문제 수)만 둔다. 점수 계산·판단 이유는 아래 "채점 기준"에 접어 둔다 */}
      <Card as="section" aria-label="점수" className="flex flex-col gap-3 p-6">
        <p className="text-caption text-ink-muted">
          {quiz.title}
          {modeLabel && ` · ${modeLabel}`}
          {date && ` · ${date}`}
        </p>
        <h2 className="text-xl font-semibold text-heading">
          {STATUS_TITLE[quiz.mode ?? 'none'][result.assessment.status]}
        </h2>
        <p className="text-body text-ink">
          {result.totalCount}문제 중{' '}
          <strong className="text-2xl font-semibold text-primary">
            {result.correctCount}문제
          </strong>{' '}
          맞혔어요
          {/* 문제마다 1점이 아니면(서술형 부분 점수) 점수도 함께 */}
          {result.maxScore !== result.totalCount && (
            <span className="ml-2 text-caption text-ink-muted">
              점수 {result.score}/{result.maxScore}점
            </span>
          )}
        </p>
        <ScoreBar value={percent} />
        {(result.pendingCount > 0 || result.reviewCount > 0) && (
          <p className="text-body text-ink-soft">
            {result.pendingCount > 0 &&
              `AI 채점을 기다리는 답 ${result.pendingCount}개`}
            {result.pendingCount > 0 && result.reviewCount > 0 && ', '}
            {result.reviewCount > 0 &&
              `AI 판단이 엇갈리거나 확신하지 못해 확인이 필요한 답 ${result.reviewCount}개`}
            는 점수에 넣지 않았어요.
          </p>
        )}
        {result.pendingCount > 0 && (
          <div className="flex flex-col gap-2">
            <Button
              variant="secondary"
              className="self-start"
              disabled={regrade.isPending}
              onClick={() => regrade.mutate(result.submissionId)}
            >
              <RefreshCw size={16} aria-hidden="true" />
              {regrade.isPending
                ? '다시 채점하는 중…'
                : '대기 중인 답 다시 채점하기'}
            </Button>
            <ErrorText error={regrade.error} />
          </div>
        )}
        {/* 다시 채점이 끝나면 대기 답이 0개가 되어 위 묶음이 사라지므로, live 영역은 그 밖에 둔다 */}
        <AiWaitingStatus
          waiting={regrade.isPending}
          failed={regrade.isError}
          doneText="대기 중이던 답을 다시 채점했어요."
        >
          AI가 대기 중인 답을 다시 채점하는 중이에요.
        </AiWaitingStatus>
      </Card>

      {quiz.checkTopic && (
        <AsyncBoundary>
          <CheckTopicResult quiz={quiz} />
        </AsyncBoundary>
      )}
      <NextSteps quiz={quiz} result={result} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-heading">문제별 결과</h2>
        <AiLegend />
      </div>
      {!mockData && (
        <p className="-mt-2 text-body text-ink-soft">
          문제와 해설은 AI가 만들어서 틀릴 수 있어요. 이상한 문제는 자료와 함께
          확인해 주세요.
        </p>
      )}

      <ol className="flex flex-col gap-4">
        {quiz.questions.map((question, index) => {
          const item = result.results.find(
            (entry) => entry.questionId === question.id,
          );
          if (!item) return null;
          return (
            <QuestionResultCard
              key={question.id}
              index={index}
              question={question}
              item={item}
            />
          );
        })}
      </ol>

      {/* 판단 이유·점수 표·만든 방법은 근거라 지우지 않고 한곳에 접어 둔다(PDF 인쇄에서는 펼침) */}
      <Card className="p-5">
        <Disclosure label="채점 기준과 출제 방식 보기" printOpen>
          <div className="flex flex-col gap-6 pt-2">
            <AssessmentReasons result={result} />
            <Breakdown result={result} />
            <LearningDesign quiz={quiz} result={result} />
          </div>
        </Disclosure>
      </Card>

      <div className="flex flex-wrap gap-2">
        <Button to={`/quizzes/${quizId}`}>다시 풀기</Button>
        <Button to="/analysis" variant="secondary">
          학습 대시보드 보기
        </Button>
        <Button to="/quizzes" variant="secondary">
          퀴즈 목록
        </Button>
      </div>
    </div>
  );
}

function QuizResultPage() {
  const { quizId } = useParams();
  return (
    <SubPage narrow="reading" title="퀴즈 결과">
      <AsyncBoundary
        notFoundAction={{ label: '퀴즈 목록으로', to: '/quizzes' }}
      >
        <QuizResultContent quizId={Number(quizId)} />
      </AsyncBoundary>
    </SubPage>
  );
}

export default QuizResultPage;
