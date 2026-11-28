package com.msg.backend.domain.analysis.application;

import com.msg.backend.domain.analysis.dao.AnalysisModelResultRepository;
import com.msg.backend.domain.analysis.dao.AnalysisRunConversationRepository;
import com.msg.backend.domain.analysis.dao.AnalysisRunRepository;
import com.msg.backend.domain.analysis.dao.ConceptConsensusRepository;
import com.msg.backend.domain.analysis.dao.ConceptJudgmentRepository;
import com.msg.backend.domain.analysis.dao.JudgmentEvidenceRepository;
import com.msg.backend.domain.analysis.dto.AnalysisRunStartResponse;
import com.msg.backend.domain.analysis.dto.ProviderStatusResponse;
import com.msg.backend.domain.analysis.entity.AnalysisModelResult;
import com.msg.backend.domain.analysis.entity.AnalysisRun;
import com.msg.backend.domain.analysis.entity.AnalysisRunConversation;
import com.msg.backend.domain.analysis.entity.AnalysisRunStatus;
import com.msg.backend.domain.analysis.entity.ConceptConsensus;
import com.msg.backend.domain.analysis.entity.ConceptJudgment;
import com.msg.backend.domain.analysis.entity.JudgmentEvidence;
import com.msg.backend.domain.analysis.entity.UnderstandingStatus;
import com.msg.backend.domain.conversation.dao.ConversationMessageRepository;
import com.msg.backend.domain.conversation.dao.ConversationRepository;
import com.msg.backend.domain.conversation.entity.Conversation;
import com.msg.backend.domain.course.dao.CourseRepository;
import com.msg.backend.domain.course.entity.Course;
import com.msg.backend.domain.user.dao.UserRepository;
import com.msg.backend.domain.user.entity.User;
import com.msg.backend.global.error.BusinessException;
import com.msg.backend.global.llm.AiCallQuota;
import com.msg.backend.global.llm.UserAiUsage;
import com.msg.backend.global.llm.LlmClient;
import com.msg.backend.global.llm.LlmClients;
import com.msg.backend.global.llm.LlmProvider;
import com.msg.backend.global.llm.LlmRequest;
import com.msg.backend.global.llm.ModelInvoker;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.task.TaskExecutor;
import org.springframework.core.task.TaskRejectedException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * 학습 대화 개념 분석. 과목 하나의 분석 대상 대화를 설정된 모든 모델(GPT·Claude·Gemini)에 같은 지시문으로 따로 보내고,
 * 모델별 결과를 검증해 저장한 뒤 개념마다 모델 의견을 비교한다. 숙련도 점수는 만들지 않는다.
 *
 * <p>순서: (1) 요청 안에서 동의·소유·횟수 확인 후 분석 행(RUNNING)을 만들고 커밋, 실행을 백그라운드(analysisRunExecutor)에
 * 넘기고 바로 응답 → (2) DB 트랜잭션 밖에서 모델 호출(동시에, 서로의 결과를 모름) → (3) 다시 동의를 확인하고 결과 저장,
 * 숙련도 기록. 모델을 기다리는 동안 DB 연결과 잠금을 잡고 있지 않는다. 화면은 runs/latest로 끝났는지 확인한다.
 * 그 사이 동의를 철회하거나 대화를 지우면 분석 행이 지워지므로 (3)에서 결과를 버린다.
 * 백그라운드에서 생긴 오류는 요청으로 돌아가지 않으니 분석 행을 FAILED로 남긴다.
 */
@Slf4j
@Service
public class AnalysisService {

	static final String CONSENT_REQUIRED_MESSAGE = "AI 대화 분석에 동의해야 학습 분석을 할 수 있어요.";
	static final String NO_KEYWORDS_MESSAGE = "과목에 키워드를 먼저 넣어 주세요. 키워드가 분석할 개념이 돼요.";
	static final String NO_CONVERSATIONS_MESSAGE = "이 과목에 분석할 AI 대화가 없어요. 대화를 먼저 가져와 주세요.";
	static final String NO_MATCHING_MESSAGES = "과목 키워드가 들어간 대화가 없어 분석할 수 없어요.";
	static final String NO_MODEL_MESSAGE = "연결된 AI 모델이 없어 지금은 분석할 수 없어요.";
	static final String ALREADY_RUNNING_MESSAGE = "이미 분석하고 있어요. 끝난 뒤 다시 시도해 주세요.";
	static final String BUSY_MESSAGE = "지금 분석 요청이 몰려 있어요. 잠시 뒤 다시 시도해 주세요.";

	private final UserRepository userRepository;
	private final CourseRepository courseRepository;
	private final ConversationRepository conversationRepository;
	private final ConversationMessageRepository messageRepository;
	private final AnalysisRunRepository runRepository;
	private final AnalysisRunConversationRepository runConversationRepository;
	private final AnalysisModelResultRepository modelResultRepository;
	private final ConceptJudgmentRepository judgmentRepository;
	private final JudgmentEvidenceRepository evidenceRepository;
	private final ConceptConsensusRepository consensusRepository;
	private final LlmClients llmClients;
	private final ModelInvoker modelInvoker;
	private final AiCallQuota aiCallQuota;
	private final UserAiUsage userAiUsage;
	private final ModelOutputParser outputParser;
	private final AnalysisInputBuilder inputBuilder;
	private final AnalysisProperties properties;
	private final AnalysisQueryService queryService;
	private final MasteryHistoryService masteryHistoryService;
	private final TaskExecutor runExecutor;
	private final TransactionTemplate transaction;
	private final Clock clock;

	public AnalysisService(UserRepository userRepository, CourseRepository courseRepository,
			ConversationRepository conversationRepository, ConversationMessageRepository messageRepository,
			AnalysisRunRepository runRepository, AnalysisRunConversationRepository runConversationRepository,
			AnalysisModelResultRepository modelResultRepository, ConceptJudgmentRepository judgmentRepository,
			JudgmentEvidenceRepository evidenceRepository, ConceptConsensusRepository consensusRepository,
			LlmClients llmClients, ModelInvoker modelInvoker, AiCallQuota aiCallQuota, UserAiUsage userAiUsage,
			ModelOutputParser outputParser,
			AnalysisInputBuilder inputBuilder, AnalysisProperties properties, AnalysisQueryService queryService,
			MasteryHistoryService masteryHistoryService, @Qualifier("analysisRunExecutor") TaskExecutor runExecutor,
			PlatformTransactionManager transactionManager, Clock clock) {
		this.userRepository = userRepository;
		this.courseRepository = courseRepository;
		this.conversationRepository = conversationRepository;
		this.messageRepository = messageRepository;
		this.runRepository = runRepository;
		this.runConversationRepository = runConversationRepository;
		this.modelResultRepository = modelResultRepository;
		this.judgmentRepository = judgmentRepository;
		this.evidenceRepository = evidenceRepository;
		this.consensusRepository = consensusRepository;
		this.llmClients = llmClients;
		this.modelInvoker = modelInvoker;
		this.aiCallQuota = aiCallQuota;
		this.userAiUsage = userAiUsage;
		this.outputParser = outputParser;
		this.inputBuilder = inputBuilder;
		this.properties = properties;
		this.queryService = queryService;
		this.masteryHistoryService = masteryHistoryService;
		this.runExecutor = runExecutor;
		this.transaction = new TransactionTemplate(transactionManager);
		this.clock = clock;
	}

	private record Prepared(Long runId, AnalysisInput input, LocalDateTime startedAt, Long usageRecordId) {
	}

	// 키 값은 내보내지 않고, 연결됐는지만 알려 준다
	public List<ProviderStatusResponse> providers() {
		return llmClients.all().stream()
				.map(client -> new ProviderStatusResponse(client.provider().apiValue(),
						client.isConfigured() ? client.model() : null, client.isConfigured()))
				.toList();
	}

	public AnalysisRunStartResponse start(Long userId, Long courseId) {
		List<LlmClient> clients = llmClients.all();
		List<LlmClient> configured = llmClients.configured();
		if (configured.isEmpty()) {
			throw new BusinessException(HttpStatus.SERVICE_UNAVAILABLE, NO_MODEL_MESSAGE);
		}
		Prepared prepared = transaction.execute(status -> prepare(userId, courseId, configured.size()));
		try {
			runExecutor.execute(() -> execute(userId, prepared, clients, configured));
		} catch (TaskRejectedException e) {
			// 자리와 대기열이 모두 찼다. 서버 사정이니 시작하지 않은 것으로 되돌린다(분석 행과 24시간 횟수 기록을 지운다)
			log.warn("분석 실행 자리가 없어 시작하지 못했다 (run {})", prepared.runId());
			cancelStart(userId, prepared);
			throw new BusinessException(HttpStatus.SERVICE_UNAVAILABLE, BUSY_MESSAGE);
		}
		return new AnalysisRunStartResponse(prepared.runId(), AnalysisRunStatus.RUNNING.apiValue(),
				prepared.startedAt());
	}

	// 백그라운드 실행. 시작 응답은 이미 나갔으므로 예외를 밖으로 던지지 않고 결과를 분석 행에 남긴다
	private void execute(Long userId, Prepared prepared, List<LlmClient> clients, List<LlmClient> configured) {
		try {
			// 시간 예산은 실행을 시작할 때부터 센다 (대기열에서 기다린 시간은 넣지 않는다)
			Instant deadline = clock.instant().plus(properties.deadline());
			LlmRequest request = new LlmRequest(AnalysisPrompt.SYSTEM, prepared.input().userPrompt(),
					properties.maxOutputTokens());
			Map<LlmProvider, CompletableFuture<ModelInvoker.Outcome>> calls = new EnumMap<>(LlmProvider.class);
			configured.forEach(client -> calls.put(client.provider(),
					modelInvoker.invokeAsync(userId, client, request, ModelInvoker.Lane.ANALYSIS, deadline)));
			Map<LlmProvider, ModelInvoker.Outcome> outcomes = new EnumMap<>(LlmProvider.class);
			// 마감까지 오지 않은 모델은 시간 초과(실패)로 두고, 그 뒤에 온 답은 쓰지 않는다
			calls.forEach((provider, call) -> outcomes.put(provider, modelInvoker.await(call, deadline)));

			if (Boolean.TRUE.equals(transaction.execute(status -> save(userId, prepared, clients, outcomes)))) {
				// 결과가 생긴 때 숙련도 변화를 기록한다 (화면이 runs/latest를 열 때도 바뀐 것만 기록하므로 겹쳐 쌓이지 않는다)
				masteryHistoryService.recordAndAttach(userId, queryService.getRun(userId, prepared.runId()));
			}
		} catch (RuntimeException e) {
			log.error("분석을 끝내지 못했다 (run {})", prepared.runId(), e);
			markFailed(prepared.runId());
		} catch (Error e) {
			// 메모리 부족 같은 심각한 오류도 분석을 "진행 중"으로 남기지 않는다. 오류는 삼키지 않고 다시 던진다
			log.error("분석 중 심각한 오류 (run {})", prepared.runId(), e);
			markFailed(prepared.runId());
			throw e;
		}
	}

	// 시작하지 못한 분석을 없던 것으로 한다. 지우지 못하면 실패로라도 남긴다
	private void cancelStart(Long userId, Prepared prepared) {
		try {
			transaction.executeWithoutResult(status -> {
				userRepository.lockLoginUser(userId);
				runRepository.deleteAllByIdIn(List.of(prepared.runId()));
				userAiUsage.cancel(prepared.usageRecordId());
			});
		} catch (RuntimeException e) {
			log.error("시작하지 못한 분석을 되돌리지 못했다 (run {})", prepared.runId(), e);
			markFailed(prepared.runId());
		}
	}

	// 아직 RUNNING인 분석만 FAILED로 바꾼다 (이미 끝난 결과는 건드리지 않는다)
	private void markFailed(Long runId) {
		try {
			transaction.executeWithoutResult(status -> runRepository.findById(runId)
					.filter(run -> run.getStatus() == AnalysisRunStatus.RUNNING)
					.ifPresent(run -> run.finish(AnalysisRunStatus.FAILED, LocalDateTime.now(clock))));
		} catch (RuntimeException e) {
			log.error("분석을 실패로 표시하지 못했다 (run {})", runId, e);
		}
	}

	// modelCount: 이번 분석이 부를 모델 수. 사용자 몫이 그만큼 남아 있어야 시작한다(모자라면 일부 모델만 판단한 분석이 된다)
	private Prepared prepare(Long userId, Long courseId, int modelCount) {
		// 사용자 행을 잠가 같은 사용자의 동의 철회·다른 분석 시작과 차례로 처리한다
		User user = userRepository.lockLoginUser(userId);
		if (!user.isAiAnalysisConsent()) {
			throw new BusinessException(HttpStatus.FORBIDDEN, CONSENT_REQUIRED_MESSAGE);
		}
		Course course = courseRepository.getOwned(courseId, userId);
		if (course.getKeywords().isEmpty()) {
			throw new BusinessException(HttpStatus.BAD_REQUEST, NO_KEYWORDS_MESSAGE);
		}
		LocalDateTime now = LocalDateTime.now(clock);
		if (runRepository.existsByUserIdAndStatusAndCreatedAtAfter(userId, AnalysisRunStatus.RUNNING,
				now.minus(properties.runningTimeout()))) {
			throw new BusinessException(HttpStatus.CONFLICT, ALREADY_RUNNING_MESSAGE);
		}
		if (userAiUsage.countLast24Hours(userId, UserAiUsage.Kind.ANALYSIS_RUN) >= properties.dailyRunLimit()) {
			throw new BusinessException(HttpStatus.TOO_MANY_REQUESTS,
					"24시간 동안 분석할 수 있는 횟수(" + properties.dailyRunLimit() + "번)를 다 썼어요. 나중에 다시 시도해 주세요.");
		}
		aiCallQuota.ensureRemaining(userId, modelCount);
		List<Conversation> conversations = conversationRepository.findAnalyzableInCourse(userId, courseId);
		if (conversations.isEmpty()) {
			throw new BusinessException(HttpStatus.BAD_REQUEST, NO_CONVERSATIONS_MESSAGE);
		}
		AnalysisInput input = inputBuilder.build(course, conversations,
				messageRepository.findAllByConversationIdInOrderByConversationIdAscPartIndexAscSeqAsc(
						conversations.stream().map(Conversation::getId).toList()));
		if (input.sentMessages().isEmpty()) {
			throw new BusinessException(HttpStatus.BAD_REQUEST, NO_MATCHING_MESSAGES);
		}
		AnalysisRun run = runRepository.save(AnalysisRun.start(userId, courseId, AnalysisPrompt.VERSION,
				input.conversationIds().size(), input.sentMessages().size(), input.truncatedMessageCount(),
				input.userPrompt().length(), now));
		Long usageRecordId = userAiUsage.record(userId, UserAiUsage.Kind.ANALYSIS_RUN);
		runConversationRepository.saveAll(input.conversationIds().stream()
				.map(conversationId -> AnalysisRunConversation.of(run.getId(), conversationId))
				.toList());
		return new Prepared(run.getId(), input, run.getCreatedAt(), usageRecordId);
	}

	// 결과를 저장했으면 true. 그 사이 동의를 철회했거나 쓴 대화를 지웠으면 결과를 버리고 false
	private boolean save(Long userId, Prepared prepared, List<LlmClient> clients,
			Map<LlmProvider, ModelInvoker.Outcome> outcomes) {
		User user = userRepository.lockLoginUser(userId);
		// 철회하거나 쓴 대화를 지우면 분석 행이 지워진다(AnalysisCleanup). 동의만 꺼진 경우도 저장하지 않고 실패로 남긴다
		AnalysisRun run = runRepository.findByIdAndUserId(prepared.runId(), userId).orElse(null);
		if (run == null || !user.isAiAnalysisConsent()) {
			log.info("분석하는 동안 대화나 AI 대화 분석 동의가 바뀌어 결과를 버린다 (run {})", prepared.runId());
			if (run != null) {
				run.finish(AnalysisRunStatus.FAILED, LocalDateTime.now(clock));
			}
			return false;
		}
		LocalDateTime now = LocalDateTime.now(clock);
		AnalysisInput input = prepared.input();
		Map<String, List<UnderstandingStatus>> byConcept = new LinkedHashMap<>();
		input.concepts().forEach(concept -> byConcept.put(concept.key(), new ArrayList<>()));
		int called = 0;
		int succeeded = 0;
		for (LlmClient client : clients) {
			ModelInvoker.Outcome outcome = outcomes.get(client.provider());
			if (outcome == null) {
				modelResultRepository.save(AnalysisModelResult.notConfigured(run.getId(), client.provider(), now));
				continue;
			}
			called++;
			if (outcome.errorCode() != null) {
				modelResultRepository.save(AnalysisModelResult.failed(run.getId(), client.provider(), client.model(),
						outcome.errorCode().name(), outcome.attempts(), outcome.latencyMs(), now));
				continue;
			}
			String raw = outcome.response().text();
			ModelOutputParser.ParsedOutput parsed;
			try {
				parsed = outputParser.parse(raw, input);
			} catch (ModelOutputParser.InvalidOutputException e) {
				log.warn("{} 모델 답변이 약속한 형식이 아니다: {}", client.provider(), e.getMessage());
				modelResultRepository.save(AnalysisModelResult.invalidOutput(run.getId(), client.provider(),
						client.model(), raw, outcome.response().inputTokens(), outcome.response().outputTokens(),
						outcome.attempts(), outcome.latencyMs(), now));
				continue;
			}
			succeeded++;
			AnalysisModelResult result = modelResultRepository.save(AnalysisModelResult.succeeded(run.getId(),
					client.provider(), client.model(), raw, outcome.response().inputTokens(),
					outcome.response().outputTokens(), outcome.attempts(), outcome.latencyMs(),
					parsed.droppedEvidenceCount(), now));
			for (ModelOutputParser.ParsedJudgment item : parsed.judgments()) {
				ConceptJudgment judgment = judgmentRepository.save(ConceptJudgment.of(result.getId(),
						item.concept().key(), item.concept().name(), item.reportedStatus(), item.status(),
						item.adjustedReason(), item.reason(), item.needsCheck(), item.recommendedActivity())
						.withMisconception(item.misconception()));
				evidenceRepository.saveAll(item.evidence().stream()
						.map(evidence -> JudgmentEvidence.of(judgment.getId(), evidence.messageId(), evidence.kind(),
								evidence.note()).withBehavior(evidence.behavior()))
						.toList());
				byConcept.get(item.concept().key()).add(item.status());
			}
		}
		for (AnalysisInput.Concept concept : input.concepts()) {
			ConsensusCalculator.Result result = ConsensusCalculator.compare(byConcept.get(concept.key()));
			consensusRepository.save(ConceptConsensus.of(run.getId(), concept.key(), concept.name(), result.outcome(),
					result.status(), result.judgedCount(), result.agreeCount(), called));
		}
		run.finish(succeeded == 0 ? AnalysisRunStatus.FAILED
				: succeeded == called ? AnalysisRunStatus.COMPLETED : AnalysisRunStatus.PARTIAL, now);
		return true;
	}
}
