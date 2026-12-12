package com.msg.backend.domain.analysis.application;

import com.msg.backend.domain.analysis.dao.AnalysisModelResultRepository;
import com.msg.backend.domain.analysis.dao.AnalysisRunRepository;
import com.msg.backend.domain.analysis.dao.ConceptConsensusRepository;
import com.msg.backend.domain.analysis.dao.ConceptFeedbackRepository;
import com.msg.backend.domain.analysis.dao.ConceptJudgmentRepository;
import com.msg.backend.domain.analysis.dao.JudgmentEvidenceRepository;
import com.msg.backend.domain.analysis.dao.ModelResultSummary;
import com.msg.backend.domain.analysis.dto.AnalysisRunResponse;
import com.msg.backend.domain.analysis.dto.FeedbackResponse;
import com.msg.backend.domain.analysis.dto.LatestAnalysisResponse;
import com.msg.backend.domain.analysis.entity.AnalysisRun;
import com.msg.backend.domain.analysis.entity.AnalysisRunStatus;
import com.msg.backend.domain.analysis.entity.ConceptConsensus;
import com.msg.backend.domain.analysis.entity.ConceptFeedback;
import com.msg.backend.domain.analysis.entity.ConceptJudgment;
import com.msg.backend.domain.analysis.entity.ConsensusOutcome;
import com.msg.backend.domain.analysis.entity.FeedbackType;
import com.msg.backend.domain.analysis.entity.JudgmentEvidence;
import com.msg.backend.domain.analysis.entity.ModelResultStatus;
import com.msg.backend.domain.analysis.entity.UnderstandingStatus;
import com.msg.backend.domain.conversation.dao.ConversationMessageRepository;
import com.msg.backend.domain.conversation.dao.ConversationRepository;
import com.msg.backend.domain.conversation.dao.ConversationTitle;
import com.msg.backend.domain.conversation.dao.MessageHead;
import com.msg.backend.domain.conversation.entity.MessageRole;
import com.msg.backend.domain.course.dao.CourseRepository;
import com.msg.backend.domain.course.entity.Course;
import com.msg.backend.domain.quiz.application.QuizProperties;
import com.msg.backend.domain.quiz.application.QuizStatsService;
import com.msg.backend.domain.quiz.dto.ConceptQuizStatsResponse;
import com.msg.backend.global.error.BusinessException;
import com.msg.backend.global.llm.LlmException;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 저장한 분석 결과를 화면용으로 묶는다. 모델별 판단·근거, 개념별 비교, 사용자 피드백, 추천 순서를 함께 준다.
 * 근거 메시지는 사용자 본인의 대화라 앞부분(120자)을 함께 보여 준다.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AnalysisQueryService {

	static final String RUN_NOT_FOUND_MESSAGE = "분석 결과를 찾을 수 없어요.";
	static final String NO_RUN_MESSAGE = "아직 이 과목을 분석한 결과가 없어요.";
	static final String UNFINISHED_MESSAGE = "분석이 제시간에 끝나지 않아 결과를 받지 못했어요.";
	// 모델이 하나 이상 판단한 분석만 화면 결과로 쓴다. 모두 실패한 분석(FAILED)은 이전 결과를 덮지 않는다(#209)
	private static final Set<AnalysisRunStatus> JUDGED = Set.of(AnalysisRunStatus.COMPLETED, AnalysisRunStatus.PARTIAL);

	private final AnalysisRunRepository runRepository;
	private final AnalysisModelResultRepository modelResultRepository;
	private final ConceptJudgmentRepository judgmentRepository;
	private final JudgmentEvidenceRepository evidenceRepository;
	private final ConceptConsensusRepository consensusRepository;
	private final ConceptFeedbackRepository feedbackRepository;
	private final ConversationRepository conversationRepository;
	private final ConversationMessageRepository messageRepository;
	private final CourseRepository courseRepository;
	private final QuizStatsService quizStatsService;
	private final MasteryCalculator masteryCalculator;
	private final AnalysisProperties properties;
	private final QuizProperties quizProperties;
	private final Clock clock;

	public AnalysisRunResponse getRun(Long userId, Long runId) {
		AnalysisRun run = runRepository.findByIdAndUserId(runId, userId)
				.orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, RUN_NOT_FOUND_MESSAGE));
		return toResponse(run, courseRepository.findById(run.getCourseId()).orElse(null));
	}

	// 과목의 최근 분석: 모델이 하나 이상 판단한 가장 최근 분석과, 그 뒤에 시작한 분석이 진행 중·결과 없음이면 그 시도.
	// 둘 다 없으면(한 번도 분석하지 않음) 404
	public LatestAnalysisResponse getLatest(Long userId, Long courseId) {
		// 소유 확인과 퀴즈 결과 집계에 같은 과목 행을 쓴다 (한 번만 읽는다)
		Course course = courseRepository.getOwned(courseId, userId);
		AnalysisRun judged = runRepository.findFirstByUserIdAndCourseIdAndStatusInOrderByIdDesc(userId, courseId, JUDGED)
				.orElse(null);
		LatestAnalysisResponse.LastAttempt attempt = runRepository
				.findFirstByUserIdAndCourseIdOrderByIdDesc(userId, courseId)
				.filter(newest -> judged == null || !newest.getId().equals(judged.getId()))
				.map(this::lastAttempt)
				.orElse(null);
		if (judged == null && attempt == null) {
			throw new BusinessException(HttpStatus.NOT_FOUND, NO_RUN_MESSAGE);
		}
		return new LatestAnalysisResponse(judged == null ? null : toResponse(judged, course), attempt);
	}

	// 판단한 모델이 없는 시도. 시작한 지 runningTimeout이 지나도 RUNNING이면(서버가 중간에 멈춤) 끝나지 못한 것으로 본다
	private LatestAnalysisResponse.LastAttempt lastAttempt(AnalysisRun run) {
		if (run.getStatus() == AnalysisRunStatus.RUNNING) {
			boolean active = run.getCreatedAt().isAfter(LocalDateTime.now(clock).minus(properties.runningTimeout()));
			return new LatestAnalysisResponse.LastAttempt(run.getId(), active ? "running" : "failed",
					run.getCreatedAt(), null, active ? null : UNFINISHED_MESSAGE);
		}
		return new LatestAnalysisResponse.LastAttempt(run.getId(), "failed", run.getCreatedAt(),
				run.getCompletedAt(), failedMessage(run));
	}

	// 모두 실패한 이유. 부른 모델의 이유가 모두 같으면 그 이유를 덧붙인다 (예: 모두 호출 한도 초과)
	private String failedMessage(AnalysisRun run) {
		List<ModelResultSummary> called = modelResultRepository.findSummariesByRunId(run.getId()).stream()
				.filter(result -> result.status() != ModelResultStatus.NOT_CONFIGURED)
				.toList();
		if (called.isEmpty()) {
			return "분석 결과를 받지 못했어요.";
		}
		String summary = called.size() == 1 ? "연결된 모델이 결과를 주지 못했어요."
				: "연결된 모델 " + called.size() + "개가 모두 결과를 주지 못했어요.";
		List<String> reasons = called.stream().map(AnalysisQueryService::message).distinct().toList();
		return reasons.size() == 1 ? summary + " " + reasons.get(0) : summary;
	}

	// course: 분석한 과목 (run.getCourseId()). 없으면 null이고 퀴즈 결과를 붙이지 않는다
	private AnalysisRunResponse toResponse(AnalysisRun run, Course course) {
		// GPT → Claude → Gemini (LlmProvider 순서. DB는 글자 순으로 정렬하므로 여기서 다시 정렬한다)
		// 화면에 쓰는 칸만 읽는다 (답변 원본 raw_output 제외)
		List<ModelResultSummary> results = modelResultRepository.findSummariesByRunId(run.getId()).stream()
				.sorted(Comparator.comparing(ModelResultSummary::provider))
				.toList();
		Map<Long, ModelResultSummary> resultById = results.stream()
				.collect(Collectors.toMap(ModelResultSummary::id, Function.identity()));
		List<ConceptJudgment> judgments = resultById.isEmpty() ? List.of()
				: judgmentRepository.findAllByModelResultIdIn(resultById.keySet());
		Map<Long, List<JudgmentEvidence>> evidenceByJudgment = (judgments.isEmpty() ? List.<JudgmentEvidence>of()
				: evidenceRepository.findAllByJudgmentIdInOrderByIdAsc(
						judgments.stream().map(ConceptJudgment::getId).toList()))
				.stream().collect(Collectors.groupingBy(JudgmentEvidence::getJudgmentId));
		// 근거 메시지는 발췌에 쓰는 앞부분만, 대화는 제목만 읽는다 (본문 전체는 최대 2만 자)
		Set<Long> messageIds = evidenceByJudgment.values().stream()
				.flatMap(List::stream).map(JudgmentEvidence::getMessageId).collect(Collectors.toSet());
		Map<Long, MessageHead> messages = (messageIds.isEmpty() ? List.<MessageHead>of()
				: messageRepository.findHeadsByIdIn(messageIds))
				.stream().collect(Collectors.toMap(MessageHead::id, Function.identity()));
		Set<Long> conversationIds = messages.values().stream()
				.map(MessageHead::conversationId).collect(Collectors.toSet());
		Map<Long, String> conversations = (conversationIds.isEmpty() ? List.<ConversationTitle>of()
				: conversationRepository.findTitlesByIdIn(conversationIds))
				.stream().collect(Collectors.toMap(ConversationTitle::id, ConversationTitle::title));
		List<ConceptFeedback> courseFeedback = feedbackRepository
				.findAllByUserIdAndCourseIdOrderByIdAsc(run.getUserId(), run.getCourseId());
		Map<String, ConceptFeedback> feedback = courseFeedback.stream()
				.collect(Collectors.toMap(ConceptFeedback::getConceptKey, Function.identity()));

		List<AnalysisRunResponse.ModelResult> models = results.stream()
				.map(result -> new AnalysisRunResponse.ModelResult(result.provider().apiValue(), result.model(),
						result.status().apiValue(), message(result),
						(int) judgments.stream().filter(j -> j.getModelResultId().equals(result.id())).count(),
						result.droppedEvidenceCount()))
				.toList();

		// 퀴즈 결과는 대화 분석과 따로 센 값이라 모델 판단을 바꾸지 않고 나란히 보여 준다. 추천 순서에는 숙련도를 거쳐서만 들어간다
		// 피드백 목록은 위에서 읽은 것을 넘긴다 (같은 사용자·과목)
		Map<String, ConceptQuizStatsResponse> quizStats = (course == null ? List.<ConceptQuizStatsResponse>of()
				: quizStatsService.byCourse(run.getUserId(), course, courseFeedback)).stream()
				.filter(stat -> stat.questionCount() > 0)
				.collect(Collectors.toMap(ConceptQuizStatsResponse::conceptId, Function.identity(), (a, b) -> a));
		List<ConceptConsensus> consensus = consensusRepository.findAllByRunIdOrderByIdAsc(run.getId());
		// 숙련도를 먼저 계산해 추천 순서에 쓴다 (숙련도가 나온 개념은 그 단계, 근거 부족이면 모델 판단)
		Map<String, AnalysisRunResponse.Mastery> masteryByConcept = new HashMap<>();
		for (ConceptConsensus item : consensus) {
			List<ConceptJudgment> conceptJudgments = judgments.stream()
					.filter(judgment -> judgment.getConceptKey().equals(item.getConceptKey()))
					.toList();
			masteryByConcept.put(item.getConceptKey(),
					mastery(item, userConversationCount(conceptJudgments, evidenceByJudgment, messages),
							quizStats.get(item.getConceptKey())));
		}
		List<ConceptConsensus> ordered = new ArrayList<>(consensus);
		ordered.sort(Comparator
				.comparing((ConceptConsensus c) -> wantsToStudy(feedback.get(c.getConceptKey())) ? 0 : 1)
				.thenComparing(c -> rank(c, masteryByConcept.get(c.getConceptKey()).level())));
		List<AnalysisRunResponse.ConceptResult> concepts = new ArrayList<>();
		for (int i = 0; i < ordered.size(); i++) {
			ConceptConsensus item = ordered.get(i);
			ConceptFeedback mine = feedback.get(item.getConceptKey());
			List<ConceptJudgment> conceptJudgments = judgments.stream()
					.filter(judgment -> judgment.getConceptKey().equals(item.getConceptKey()))
					.toList();
			List<AnalysisRunResponse.Judgment> modelJudgments = conceptJudgments.stream()
					.sorted(Comparator.comparing(judgment -> resultById.get(judgment.getModelResultId()).provider()))
					.map(judgment -> toJudgment(judgment, resultById.get(judgment.getModelResultId()),
							evidenceByJudgment.getOrDefault(judgment.getId(), List.of()), messages, conversations))
					.toList();
			int misconceptions = (int) modelJudgments.stream().filter(j -> j.aiMisconception() != null).count();
			concepts.add(new AnalysisRunResponse.ConceptResult(item.getConceptName(),
					new AnalysisRunResponse.Comparison(item.getOutcome().apiValue(),
							item.getStatus() == null ? null : item.getStatus().apiValue(), item.getJudgedCount(),
							item.getAgreeCount(), item.getCalledCount()),
					modelJudgments, mine == null ? null : FeedbackResponse.from(mine), i + 1,
					mine != null && mine.getFeedback() == FeedbackType.ALREADY_KNOW,
					quizStats.get(item.getConceptKey()),
					masteryByConcept.get(item.getConceptKey()),
					new AnalysisRunResponse.Misconception(misconceptions, item.getJudgedCount()),
					verification(item, misconceptions, quizStats.get(item.getConceptKey()))));
		}
		return new AnalysisRunResponse(run.getId(), run.getCourseId(), run.getStatus().apiValue(),
				run.getPromptVersion(), run.getCreatedAt(), run.getCompletedAt(),
				new AnalysisRunResponse.Input(run.getConversationCount(), run.getMessageCount(),
						run.getTruncatedMessageCount()),
				models, concepts);
	}

	// 숙련도: 퀴즈(채점이 끝난 문제마다 득점률)와 대화(사용자가 쓴 근거 메시지가 있는 대화 수 + 모델 비교가 일치한 상태)를 규칙으로 계산한다.
	// 대화 수는 모델이 여럿이어도 같은 대화는 한 번만 센다(모델이 같은 판단을 해도 근거가 늘지 않는다).
	// TODO(미결): 대화 신호를 메시지 단위로 세는 방법은 백엔드 담당과 정하기 (지금은 개념 단위 판단을 대화 수만큼 센다)
	private AnalysisRunResponse.Mastery mastery(ConceptConsensus item, int conversationCount,
			ConceptQuizStatsResponse quiz) {
		MasteryCalculator.Result result = masteryCalculator.calculate(quiz, conversationCount, item.getStatus());
		return new AnalysisRunResponse.Mastery(result.level().apiValue(), result.score(), result.evidenceWeight(),
				result.quizGradedCount(), result.quizRate(), result.conversationCount(),
				result.conversationStatus() == null ? null : result.conversationStatus().apiValue(),
				result.formulaVersion(), result.quizNeeded(), List.of());
	}

	// 숙련도의 대화 수: 개념 판단의 근거 중 사용자가 쓴 근거(EvidenceKind.writtenByUser)가 있는 대화 수.
	// 응답 근거(toJudgment)와 같이 아직 남아 있는 메시지만 센다
	private static int userConversationCount(List<ConceptJudgment> conceptJudgments,
			Map<Long, List<JudgmentEvidence>> evidenceByJudgment, Map<Long, MessageHead> messages) {
		return (int) conceptJudgments.stream()
				.flatMap(judgment -> evidenceByJudgment.getOrDefault(judgment.getId(), List.of()).stream())
				.filter(evidence -> evidence.getKind().writtenByUser())
				.map(evidence -> messages.get(evidence.getMessageId()))
				.filter(java.util.Objects::nonNull)
				.map(MessageHead::conversationId)
				.distinct().count();
	}

	// 검증 상태: 모델 의견 비교 + 실제 퀴즈 결과 (ConceptVerification, 코드 규칙)
	private AnalysisRunResponse.Verification verification(ConceptConsensus item, int misconceptions,
			ConceptQuizStatsResponse quiz) {
		ConceptVerification.Result result = ConceptVerification.evaluate(new ConceptVerification.Input(
				item.getOutcome(), item.getStatus(), item.getJudgedCount(), item.getAgreeCount(), item.getCalledCount(),
				misconceptions, quiz == null ? null
						: new ConceptVerification.Quiz(quiz.gradedCount(), quiz.score(), quiz.maxScore(),
								quiz.pendingCount() + quiz.reviewCount())),
				quizProperties.assessment().confirmMinGraded(), quizProperties.assessment().conceptMinRate());
		return new AnalysisRunResponse.Verification(result.status().apiValue(), result.reasons(), result.holdReason(),
				result.quizComparison(), result.recommendCheckQuiz());
	}

	// conversations: 대화 id → 제목
	private static AnalysisRunResponse.Judgment toJudgment(ConceptJudgment judgment, ModelResultSummary result,
			List<JudgmentEvidence> evidence, Map<Long, MessageHead> messages, Map<Long, String> conversations) {
		return new AnalysisRunResponse.Judgment(result.provider().apiValue(), result.model(),
				judgment.getStatus().apiValue(), judgment.getReportedStatus().apiValue(), judgment.getAdjustedReason(),
				judgment.getReason(), judgment.getNeedsCheck(), judgment.getRecommendedActivity(),
				evidence.stream()
						.filter(item -> messages.containsKey(item.getMessageId()))
						.map(item -> {
							MessageHead message = messages.get(item.getMessageId());
							return new AnalysisRunResponse.Evidence(message.id(), message.conversationId(),
									conversations.get(message.conversationId()),
									message.role() == MessageRole.USER ? "user" : "assistant",
									item.getKind().apiValue(), item.getNote(),
									// 앞 401자로 만들어도 본문 전체로 만든 발췌와 같다 (MessageHead)
									EvidenceExcerpt.of(message.head()),
									item.getBehavior() == null ? null : item.getBehavior().apiValue());
						})
						.toList(),
				judgment.getMisconception());
	}

	private static boolean wantsToStudy(ConceptFeedback feedback) {
		return feedback != null && feedback.getFeedback() == FeedbackType.WANT_TO_STUDY;
	}

	// 추천 순서 (코드 규칙). 숙련도 단계가 나온 개념은 그 단계로: 보완 필요는 이해 부족과, 보통은 부분 이해와 같은 자리,
	// 강점은 맨 뒤. 숙련도가 근거 부족이면 모델 판단으로: 이해 부족 → 부분 이해 → 의견 불일치 → 근거 부족·결과 없음 → 이해.
	// 퀴즈로 강점이 된 개념이 모델 판단만 보고 앞에 남지 않게 한다 (숙련도는 퀴즈를 대화보다 무겁게 반영한 규칙 계산 값)
	static int rank(ConceptConsensus consensus, String masteryLevel) {
		if (MasteryCalculator.Level.NEEDS_WORK.apiValue().equals(masteryLevel)) {
			return 0;
		}
		if (MasteryCalculator.Level.NORMAL.apiValue().equals(masteryLevel)) {
			return 1;
		}
		if (MasteryCalculator.Level.STRONG.apiValue().equals(masteryLevel)) {
			return 5;
		}
		return rank(consensus);
	}

	private static int rank(ConceptConsensus consensus) {
		if (consensus.getOutcome() == ConsensusOutcome.DISAGREEMENT) {
			return 2;
		}
		UnderstandingStatus status = consensus.getStatus();
		if (status == null) {
			return 3;
		}
		return switch (status) {
			case NOT_UNDERSTOOD -> 0;
			case PARTIAL -> 1;
			case INSUFFICIENT_EVIDENCE -> 3;
			case UNDERSTOOD -> 4;
		};
	}

	private static String message(ModelResultSummary result) {
		if (result.status() == ModelResultStatus.SUCCEEDED) {
			return null;
		}
		if (result.status() == ModelResultStatus.NOT_CONFIGURED) {
			return "이 모델은 연결되지 않아 부르지 않았어요.";
		}
		if (result.status() == ModelResultStatus.INVALID_OUTPUT) {
			return "약속한 형식으로 답하지 않아 결과에서 뺐어요.";
		}
		LlmException.Code code;
		try {
			code = LlmException.Code.valueOf(result.errorCode());
		} catch (RuntimeException e) {
			return "결과를 받지 못했어요.";
		}
		return switch (code) {
			case TIMEOUT -> "응답 시간이 지나 결과를 받지 못했어요.";
			case RATE_LIMITED -> "호출 한도를 넘어 결과를 받지 못했어요.";
			case SERVER_ERROR -> "제공사 서버 오류로 결과를 받지 못했어요.";
			case AUTH_FAILED -> "API 키가 맞지 않아 부르지 못했어요.";
			case REJECTED -> "요청이 거절됐어요. 모델 이름이나 계정 상태(크레딧·권한)를 확인해 주세요.";
			case NETWORK -> "제공사에 연결하지 못했어요.";
			case BAD_RESPONSE -> "응답을 읽지 못했어요.";
			case DAILY_LIMIT -> "오늘 서비스 전체 AI 사용량이 다 차서 부르지 않았어요.";
			case USER_DAILY_LIMIT -> "오늘 쓸 수 있는 AI 사용량을 다 써서 부르지 않았어요.";
		};
	}
}
