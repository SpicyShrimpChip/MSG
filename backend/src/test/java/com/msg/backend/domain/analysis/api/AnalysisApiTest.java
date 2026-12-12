package com.msg.backend.domain.analysis.api;

import static com.msg.backend.support.TestApi.bearer;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.msg.backend.domain.analysis.application.AnalysisQueryService;
import com.msg.backend.domain.analysis.application.AnalysisRunRecovery;
import com.msg.backend.domain.analysis.application.MasteryHistoryService;
import com.msg.backend.domain.analysis.dto.AnalysisRunResponse;
import com.msg.backend.domain.auth.dao.RefreshTokenRepository;
import com.msg.backend.domain.user.dao.UserRepository;
import com.msg.backend.global.llm.AiCallQuota;
import com.msg.backend.global.llm.LlmException;
import com.msg.backend.global.llm.LlmProvider;
import com.msg.backend.global.llm.LlmRequest;
import com.msg.backend.global.llm.LlmResponse;
import com.msg.backend.support.FakeLlmClients;
import com.msg.backend.support.IntegrationTest;
import com.msg.backend.support.SqlCounter;
import com.msg.backend.support.TestApi;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.jayway.jsonpath.JsonPath;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationContext;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/**
 * 학습 대화 개념 분석과 학습 피드백. 실제 AI 제공사 대신 테스트 전용 가짜 모델(FakeLlmClients)을 쓴다.
 * 대화 내용은 모두 가상 값이다. 회원을 지우면 과목·대화·분석·피드백이 함께 지워지므로 매번 회원부터 새로 만든다.
 */
@IntegrationTest
class AnalysisApiTest {

	@Autowired
	private MockMvc mockMvc;
	@Autowired
	private ObjectMapper objectMapper;
	@Autowired
	private UserRepository userRepository;
	@Autowired
	private RefreshTokenRepository refreshTokenRepository;
	@Autowired
	private JdbcTemplate jdbcTemplate;
	@Autowired
	private FakeLlmClients models;
	@Autowired
	private Clock clock;
	@Autowired
	private AnalysisRunRecovery recovery;
	@Autowired
	private ApplicationContext applicationContext;
	@Autowired
	private AnalysisQueryService queryService;
	@Autowired
	private MasteryHistoryService masteryHistoryService;
	@Autowired
	private SqlCounter sqlCounter;

	private String token;
	private long courseId;
	// 가져온 대화의 메시지 id (순서대로)
	private List<Long> m;

	@BeforeEach
	void setUp() throws Exception {
		models.resetAll();
		refreshTokenRepository.deleteAllInBatch();
		userRepository.deleteAllInBatch();
		token = signupAndLogin("me@example.com", true);
		courseId = createCourse(token, "운영체제", List.of("교착 상태", "페이징", "스케줄링"));
		importConversation(token, courseId, "c-1", "운영체제 질문", List.of(
				"user:교착 상태 네 가지 조건은 상호 배제, 점유 대기, 비선점, 순환 대기 맞지?",
				"assistant:네, 맞아요. 네 조건이 모두 있어야 교착 상태가 생겨요.",
				"user:페이징이 뭐야?",
				"assistant:페이징은 메모리를 같은 크기의 페이지로 나누는 방식이에요.",
				"user:아 그렇구나. 주말에 영화 봤어",
				"assistant:재미있었겠네요.",
				"user:점심 메뉴 고민된다"));
		m = jdbcTemplate.queryForList("select id from conversation_message order by part_index, seq", Long.class);
	}

	// ---------- 모델 연결 상태 ----------

	@Test
	void 모델_연결_상태는_설정_여부만_보여_주고_키는_내보내지_않는다() throws Exception {
		models.get(LlmProvider.GPT).answer("{}");

		mockMvc.perform(get("/api/analysis/providers").header(HttpHeaders.AUTHORIZATION, bearer(token)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data", hasSize(3)))
				.andExpect(jsonPath("$.data[0].provider").value("gpt"))
				.andExpect(jsonPath("$.data[0].configured").value(true))
				.andExpect(jsonPath("$.data[0].model").value("fake-gpt"))
				.andExpect(jsonPath("$.data[1].provider").value("claude"))
				.andExpect(jsonPath("$.data[1].configured").value(false))
				.andExpect(jsonPath("$.data[1].model").doesNotExist())
				.andExpect(jsonPath("$.data[2].provider").value("gemini"))
				.andExpect(jsonPath("$.data[0].apiKey").doesNotExist());
	}

	@Test
	void 설정된_모델이_없으면_503이고_분석_기록을_만들지_않는다() throws Exception {
		run(token, courseId)
				.andExpect(status().isServiceUnavailable())
				.andExpect(jsonPath("$.message").value("연결된 AI 모델이 없어 지금은 분석할 수 없어요."));
		assertThat(count("analysis_run")).isZero();
	}

	// ---------- 세 모델 비교 ----------

	@Test
	void 세_모델이_같은_입력을_따로_분석하고_개념별로_의견을_비교한다() throws Exception {
		models.get(LlmProvider.GPT).answer(answer(
				concept("교착 상태", "understood", evidence(m.get(0), "user_explanation")),
				concept("페이징", "not_understood", evidence(m.get(2), "user_question", "confusion_expressed")),
				concept("스케줄링", "insufficient_evidence")));
		models.get(LlmProvider.CLAUDE).answer(answer(
				concept("교착 상태", "understood", evidence(m.get(0), "user_explanation")),
				concept("페이징", "partial", evidence(m.get(2), "user_explanation", "incorrect_explanation")),
				concept("스케줄링", "insufficient_evidence")));
		// AI 설명만 근거로 이해했다고 함(→ 근거 부족) + 보내지 않은 메시지 근거(→ 버림)
		String geminiAnswer = answer(
				concept("교착 상태", "partial", evidence(m.get(0), "user_explanation")),
				concept("페이징", "understood", evidence(m.get(3), "ai_explanation"), evidence(9_999_999L, "user_question")),
				concept("스케줄링", "insufficient_evidence"));
		models.get(LlmProvider.GEMINI).answer(geminiAnswer);

		String body = analyzed(token, courseId).andExpect(status().isOk())
				.andExpect(jsonPath("$.data.status").value("completed"))
				.andExpect(jsonPath("$.data.promptVersion").value("concept-analysis-v2"))
				.andExpect(jsonPath("$.data.models[*].status").value(contains(
						"succeeded", "succeeded", "succeeded")))
				.andExpect(jsonPath("$.data.models[2].droppedEvidenceCount").value(1))
				// 추천 순서: 의견 불일치(페이징) → 근거 부족(스케줄링) → 이해(교착 상태)
				.andExpect(jsonPath("$.data.concepts[*].concept").value(contains(
						"페이징", "스케줄링", "교착 상태")))
				.andExpect(jsonPath("$.data.concepts[0].comparison.outcome").value("disagreement"))
				.andExpect(jsonPath("$.data.concepts[0].comparison.status").doesNotExist())
				.andExpect(jsonPath("$.data.concepts[0].comparison.judgedCount").value(3))
				.andExpect(jsonPath("$.data.concepts[0].comparison.agreeCount").value(1))
				// 숙련도: 의견이 갈려 대화 근거를 세지 않고 퀴즈도 없으므로 근거 부족이고 점수가 없다
				.andExpect(jsonPath("$.data.concepts[0].mastery.level").value("insufficient_evidence"))
				.andExpect(jsonPath("$.data.concepts[0].mastery.score").doesNotExist())
				.andExpect(jsonPath("$.data.concepts[0].mastery.formulaVersion").value(startsWith("2-")))
				.andExpect(jsonPath("$.data.concepts[0].mastery.quizNeeded").value(3))
				.andExpect(jsonPath("$.data.concepts[1].comparison.outcome").value("unanimous"))
				.andExpect(jsonPath("$.data.concepts[1].comparison.status").value("insufficient_evidence"))
				.andExpect(jsonPath("$.data.concepts[2].comparison.outcome").value("majority"))
				.andExpect(jsonPath("$.data.concepts[2].comparison.status").value("understood"))
				.andExpect(jsonPath("$.data.concepts[2].comparison.agreeCount").value(2))
				.andExpect(jsonPath("$.data.concepts[2].comparison.calledCount").value(3))
				.andExpect(jsonPath("$.data.concepts[2].studyOrder").value(3))
				// 검증 상태: 의견 불일치 → 추가 확인 필요, 근거 부족 → 판단 보류, 다수 의견이어도 퀴즈 전에는 일부 검증
				.andExpect(jsonPath("$.data.concepts[0].verification.status").value("needs_check"))
				.andExpect(jsonPath("$.data.concepts[0].verification.recommendCheckQuiz").value(true))
				.andExpect(jsonPath("$.data.concepts[1].verification.status").value("insufficient"))
				.andExpect(jsonPath("$.data.concepts[2].verification.status").value("partial"))
				.andExpect(jsonPath("$.data.concepts[2].verification.quizComparison").value("no_quiz"))
				.andExpect(jsonPath("$.data.concepts[0].misconception.flaggedCount").value(0))
				.andReturn().getResponse().getContentAsString();
		// 학습 행동은 근거마다 저장해 돌려준다
		List<String> behaviors = JsonPath.read(body, "$.data.concepts[0].judgments[*].evidence[*].behavior");
		assertThat(behaviors).contains("confusion_expressed", "incorrect_explanation");

		// Gemini의 페이징 판단: 모델이 보고한 상태는 남기고 비교에는 근거 부족으로 쓴다
		List<Map<String, Object>> geminiJudgments = JsonPath.read(body,
				"$.data.concepts[0].judgments[?(@.provider == 'gemini')]");
		Map<String, Object> geminiPaging = geminiJudgments.get(0);
		assertThat(geminiPaging.get("reportedStatus")).isEqualTo("understood");
		assertThat(geminiPaging.get("status")).isEqualTo("insufficient_evidence");
		assertThat(geminiPaging.get("adjustedReason")).isEqualTo("사용자가 쓴 메시지 근거가 없어 판단 근거 부족으로 봤어요.");
		// 근거 메시지는 대화 제목·말한 사람·앞부분과 함께 준다
		Map<String, Object> evidence = JsonPath.read(body,
				"$.data.concepts[2].judgments[0].evidence[0]");
		assertThat(((Number) evidence.get("messageId")).longValue()).isEqualTo(m.get(0));
		assertThat(evidence.get("role")).isEqualTo("user");
		assertThat(evidence.get("kind")).isEqualTo("user_explanation");
		assertThat(evidence.get("conversationTitle")).isEqualTo("운영체제 질문");
		assertThat((String) evidence.get("excerpt")).startsWith("교착 상태 네 가지 조건은");

		// 세 모델이 똑같은 입력을 받았고, 다른 모델의 판단은 들어 있지 않다
		LlmRequest gpt = models.get(LlmProvider.GPT).requests().get(0);
		assertThat(models.get(LlmProvider.CLAUDE).requests()).containsExactly(gpt);
		assertThat(models.get(LlmProvider.GEMINI).requests()).containsExactly(gpt);
		assertThat(gpt.user()).contains("[m" + m.get(0) + "] (사용자)", "[m" + m.get(3) + "] (AI)",
				"\"교착 상태\", \"페이징\", \"스케줄링\"");
		assertThat(gpt.user()).doesNotContain("understood", "fake-");
		// 키워드와 먼 메시지는 보내지 않는다 (페이징 메시지 앞뒤 하나까지만)
		assertThat(gpt.user()).contains("주말에 영화 봤어").doesNotContain("점심 메뉴");

		// 모델 답변 원본을 그대로 보관한다
		assertThat(jdbcTemplate.queryForObject(
				"select raw_output from analysis_model_result where provider = 'GEMINI'", String.class))
				.isEqualTo(geminiAnswer);
		// 보낸 메시지: 키워드가 든 0~3번과 그 앞뒤(4번)까지 5개. 5·6번은 보내지 않는다
		assertThat(jdbcTemplate.queryForObject("select message_count from analysis_run", Integer.class)).isEqualTo(5);
	}

	// 화면이 3초마다 부르는 runs/latest가 모델 답변 원본(raw_output, 최대 6만 자)과 메시지 본문 전체(최대 2만 자)를 읽지 않는다.
	// 근거 발췌는 본문 앞부분(401자)으로 만들어도 전체로 만든 것과 같아야 한다: 400자 경계에 이모지가 걸린 긴 메시지로 확인한다
	@Test
	void 최근_분석은_답변_원본과_메시지_본문_전체를_읽지_않고_발췌는_그대로다() throws Exception {
		// "[교착 상태](x…x) " 389자 뒤에 이모지: 399번째 글자가 이모지의 앞 반쪽이라 400자에서 자르면 반으로 갈린다
		String longMessage = "[교착 상태](" + "x".repeat(379) + ") " + "😀".repeat(60) + " 끝";
		importConversation(token, courseId, "c-long", "긴 메시지", List.of("user:" + longMessage));
		long longId = jdbcTemplate.queryForObject("select id from conversation_message where content = ?", Long.class,
				longMessage);
		for (LlmProvider provider : LlmProvider.values()) {
			models.get(provider).answer(answer(
					concept("교착 상태", "understood", evidence(longId, "user_explanation"), evidence(m.get(0),
							"user_explanation"))));
		}
		analyzed(token, courseId).andExpect(status().isOk());

		List<String> sql = sqlCounter.record(() -> latest(token, courseId)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.run.concepts[?(@.concept == '교착 상태')].judgments[0].evidence[0].excerpt")
						.value(contains("교착 상태 " + "😀".repeat(5) + "…")))
				.andExpect(jsonPath("$.data.run.concepts[?(@.concept == '교착 상태')].judgments[0].evidence[0].conversationTitle")
						.value(contains("긴 메시지")))
				.andExpect(jsonPath("$.data.run.concepts[?(@.concept == '교착 상태')].judgments[0].evidence[1].excerpt")
						.value(contains("교착 상태 네 가지 조건은 상호 배제, 점유 대기, 비선점, 순환 대기 맞지?")))
				.andExpect(jsonPath("$.data.run.concepts[?(@.concept == '교착 상태')].judgments[0].evidence[1].conversationTitle")
						.value(contains("운영체제 질문"))));

		assertThat(sql).noneMatch(statement -> statement.contains("raw_output"));
		assertThat(sql).filteredOn(statement -> statement.contains("conversation_message"))
				.isNotEmpty()
				.allMatch(statement -> statement.toLowerCase().contains("substr"));
	}

	@Test
	void 일부_모델이_실패하면_성공한_모델만으로_비교하고_실패를_따로_남긴다() throws Exception {
		models.get(LlmProvider.GPT).answer(answer(
				concept("교착 상태", "partial", evidence(m.get(0), "user_explanation"))));
		models.get(LlmProvider.CLAUDE).respond(request -> {
			throw new LlmException(LlmException.Code.RATE_LIMITED, "429");
		});
		models.get(LlmProvider.GEMINI).answer("분석할 수 없어요");

		analyzed(token, courseId).andExpect(status().isOk())
				.andExpect(jsonPath("$.data.status").value("partial"))
				.andExpect(jsonPath("$.data.models[1].status").value("failed"))
				.andExpect(jsonPath("$.data.models[1].message").value("호출 한도를 넘어 결과를 받지 못했어요."))
				.andExpect(jsonPath("$.data.models[2].status").value("invalid_output"))
				.andExpect(jsonPath("$.data.concepts[?(@.concept == '교착 상태')].comparison.outcome")
						.value("single_model"))
				.andExpect(jsonPath("$.data.concepts[?(@.concept == '교착 상태')].comparison.judgedCount").value(1))
				.andExpect(jsonPath("$.data.concepts[?(@.concept == '교착 상태')].comparison.calledCount").value(3))
				// GPT가 빠뜨린 개념은 판단한 모델이 없다 (근거 부족으로 채우지 않는다)
				.andExpect(jsonPath("$.data.concepts[?(@.concept == '페이징')].comparison.outcome").value("no_result"));

		// 한도 초과는 한 번 더 불러 본다
		assertThat(models.get(LlmProvider.CLAUDE).requests()).hasSize(2);
		assertThat(models.get(LlmProvider.GEMINI).requests()).hasSize(1);
	}

	@Test
	void 키가_없는_모델은_부르지_않고_미설정으로_남긴다() throws Exception {
		models.get(LlmProvider.GPT).answer(answer(concept("교착 상태", "insufficient_evidence")));

		analyzed(token, courseId).andExpect(status().isOk())
				.andExpect(jsonPath("$.data.status").value("completed"))
				.andExpect(jsonPath("$.data.models[1].status").value("not_configured"))
				.andExpect(jsonPath("$.data.models[1].model").doesNotExist())
				.andExpect(jsonPath("$.data.models[2].status").value("not_configured"))
				.andExpect(jsonPath("$.data.concepts[?(@.concept == '교착 상태')].comparison.calledCount").value(1));
	}

	// ---------- 동의·소유·입력 확인 ----------

	@Test
	void 분석할_수_없는_경우를_알려_준다() throws Exception {
		models.get(LlmProvider.GPT).answer(answer(concept("교착 상태", "insufficient_evidence")));
		String other = signupAndLogin("other@example.com", true);
		long otherCourse = createCourse(other, "자료구조", List.of("트리"));
		long noKeywords = createCourse(token, "네트워크", List.of());
		long noConversations = createCourse(token, "데이터베이스", List.of("정규화"));
		long noMatch = createCourse(token, "알고리즘", List.of("다익스트라"));
		importConversation(token, noMatch, "c-2", "잡담", List.of("user:오늘 날씨 좋다", "assistant:그러네요"));

		run(token, otherCourse).andExpect(status().isNotFound());
		run(token, noKeywords).andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message").value("과목에 키워드를 먼저 넣어 주세요. 키워드가 분석할 개념이 돼요."));
		run(token, noConversations).andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message").value("이 과목에 분석할 AI 대화가 없어요. 대화를 먼저 가져와 주세요."));
		run(token, noMatch).andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message").value("과목 키워드가 들어간 대화가 없어 분석할 수 없어요."));
		assertThat(count("analysis_run")).isZero();
		assertThat(models.get(LlmProvider.GPT).requests()).isEmpty();
	}

	@Test
	void AI_대화_분석에_동의하지_않으면_403() throws Exception {
		models.get(LlmProvider.GPT).answer(answer(concept("교착 상태", "insufficient_evidence")));
		consent(token, false);
		// 철회로 대화가 지워졌으므로 다시 동의하기 전에는 분석할 수 없다
		run(token, courseId).andExpect(status().isForbidden())
				.andExpect(jsonPath("$.message").value("AI 대화 분석에 동의해야 학습 분석을 할 수 있어요."));
		assertThat(models.get(LlmProvider.GPT).requests()).isEmpty();
	}

	@Test
	void 이미_분석_중이거나_24시간_횟수를_넘으면_막는다() throws Exception {
		models.get(LlmProvider.GPT).answer(answer(concept("교착 상태", "insufficient_evidence")));
		Long userId = userId("me@example.com");
		jdbcTemplate.update("insert into analysis_run (user_id, course_id, status, prompt_version, conversation_count,"
				+ " message_count, truncated_message_count, input_chars, created_at) values (?, ?, 'RUNNING', 'v', 1, 1, 0,"
				+ " 1, current_timestamp)", userId, courseId);
		run(token, courseId).andExpect(status().isConflict());

		jdbcTemplate.update("update analysis_run set status = 'COMPLETED'");
		// 횟수는 analysis_run이 아니라 user_ai_usage로 센다 (과목·대화를 지워도 줄지 않게)
		for (int i = 0; i < 10; i++) {
			jdbcTemplate.update("insert into user_ai_usage (user_id, kind, created_at)"
					+ " values (?, 'ANALYSIS_RUN', current_timestamp)", userId);
		}
		run(token, courseId).andExpect(status().isTooManyRequests());
	}

	@Test
	void 과목을_지워도_24시간_분석_횟수는_줄지_않는다() throws Exception {
		models.get(LlmProvider.GPT).answer(answer(
				concept("교착 상태", "understood", evidence(m.get(0), "user_explanation"))));
		analyzed(token, courseId).andExpect(status().isOk());

		mockMvc.perform(delete("/api/courses/" + courseId).header(HttpHeaders.AUTHORIZATION, bearer(token)))
				.andExpect(status().isOk());

		assertThat(count("analysis_run")).isZero();
		assertThat(jdbcTemplate.queryForObject("select count(*) from user_ai_usage where kind = 'ANALYSIS_RUN'",
				Integer.class)).isEqualTo(1);
	}

	@Test
	void 남의_분석_결과는_볼_수_없다() throws Exception {
		models.get(LlmProvider.GPT).answer(answer(concept("교착 상태", "insufficient_evidence")));
		String other = signupAndLogin("other@example.com", true);
		mockMvc.perform(get("/api/analysis/courses/" + courseId + "/runs/latest")
						.header(HttpHeaders.AUTHORIZATION, bearer(token)))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.message").value("아직 이 과목을 분석한 결과가 없어요."));

		long runId = runId(analyzed(token, courseId).andExpect(status().isOk()));

		mockMvc.perform(get("/api/analysis/runs/" + runId).header(HttpHeaders.AUTHORIZATION, bearer(other)))
				.andExpect(status().isNotFound());
		mockMvc.perform(get("/api/analysis/courses/" + courseId + "/runs/latest")
						.header(HttpHeaders.AUTHORIZATION, bearer(other)))
				.andExpect(status().isNotFound());
		mockMvc.perform(get("/api/analysis/courses/" + courseId + "/runs/latest")
						.header(HttpHeaders.AUTHORIZATION, bearer(token)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.run.id").value(runId))
				.andExpect(jsonPath("$.data.lastAttempt").doesNotExist());
	}

	// ---------- 삭제 정책 ----------

	@Test
	void 동의를_철회하면_분석_결과를_지우고_사용자_피드백은_남긴다() throws Exception {
		models.get(LlmProvider.GPT).answer(answer(concept("교착 상태", "insufficient_evidence")));
		long runId = runId(analyzed(token, courseId));
		saveFeedback(token, courseId, "교착 상태", "already_know", null, runId).andExpect(status().isOk());

		consent(token, false);

		assertThat(count("analysis_run")).isZero();
		assertThat(count("analysis_model_result")).isZero();
		assertThat(count("analysis_concept_judgment")).isZero();
		assertThat(count("analysis_concept_consensus")).isZero();
		assertThat(count("concept_mastery")).isZero();
		assertThat(count("concept_feedback")).isEqualTo(1);
		assertThat(jdbcTemplate.queryForObject("select analysis_run_id from concept_feedback", Long.class)).isNull();
	}

	@Test
	void 대화를_지우면_그_대화를_쓴_분석도_지운다() throws Exception {
		models.get(LlmProvider.GPT).answer(answer(
				concept("교착 상태", "understood", evidence(m.get(0), "user_explanation"))));
		analyzed(token, courseId).andExpect(status().isOk());
		long conversationId = jdbcTemplate.queryForObject("select id from conversation", Long.class);

		mockMvc.perform(delete("/api/conversations/" + conversationId).header(HttpHeaders.AUTHORIZATION, bearer(token)))
				.andExpect(status().isOk());

		assertThat(count("analysis_run")).isZero();
		assertThat(count("analysis_judgment_evidence")).isZero();
		assertThat(count("concept_mastery")).isZero();
	}

	@Test
	void 분석하는_동안_대화를_지우면_결과를_버리고_분석도_남기지_않는다() throws Exception {
		long conversationId = jdbcTemplate.queryForObject("select id from conversation", Long.class);
		String answer = answer(concept("교착 상태", "understood", evidence(m.get(0), "user_explanation")));
		models.get(LlmProvider.GPT).respond(request -> {
			// 모델이 답하기 전에 사용자가 대화를 지운다 (그 대화를 쓴 분석이 함께 지워진다)
			try {
				mockMvc.perform(delete("/api/conversations/" + conversationId)
								.header(HttpHeaders.AUTHORIZATION, bearer(token)))
						.andExpect(status().isOk());
			} catch (Exception e) {
				throw new IllegalStateException(e);
			}
			return new LlmResponse(answer, 100, 50);
		});

		run(token, courseId).andExpect(status().isAccepted());

		assertThat(count("analysis_run")).isZero();
		assertThat(count("analysis_model_result")).isZero();
		assertThat(count("concept_mastery")).isZero();
	}

	@Test
	void 분석하는_동안_동의가_꺼지면_결과를_저장하지_않고_실패로_남긴다() throws Exception {
		String answer = answer(concept("교착 상태", "understood", evidence(m.get(0), "user_explanation")));
		models.get(LlmProvider.GPT).respond(request -> {
			// 분석 행은 남아 있는데 동의만 꺼진 경우 (철회 API는 행까지 지우므로 표를 직접 바꾼다)
			jdbcTemplate.update("update users set ai_analysis_consent = false");
			return new LlmResponse(answer, 100, 50);
		});

		run(token, courseId).andExpect(status().isAccepted());

		assertThat(jdbcTemplate.queryForObject("select status from analysis_run", String.class)).isEqualTo("FAILED");
		assertThat(count("analysis_model_result")).isZero();
		assertThat(count("concept_mastery")).isZero();
	}

	@Test
	void 결과를_저장하다_예상하지_못한_오류가_나면_분석을_실패로_남긴다() throws Exception {
		String answer = answer(concept("교착 상태", "understood", evidence(m.get(0), "user_explanation")));
		models.get(LlmProvider.GPT).respond(request -> {
			// 같은 개념 비교 줄을 미리 넣어 두어 저장이 유일 조건 위반으로 실패하게 한다
			jdbcTemplate.update("insert into analysis_concept_consensus (run_id, concept_key, concept_name, outcome,"
					+ " judged_count, agree_count, called_count) select id, '교착 상태', '교착 상태', 'NO_RESULT', 0, 0, 1"
					+ " from analysis_run where status = 'RUNNING'");
			return new LlmResponse(answer, 100, 50);
		});

		run(token, courseId).andExpect(status().isAccepted());

		assertThat(jdbcTemplate.queryForObject("select status from analysis_run", String.class)).isEqualTo("FAILED");
		assertThat(count("analysis_model_result")).isZero();
		latest(token, courseId)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.lastAttempt.status").value("failed"));
	}

	// ---------- 숙련도 기록 (변화 추이) ----------

	@Test
	void 숙련도는_바뀌었을_때만_기록하고_응답에_기록을_붙인다() throws Exception {
		models.get(LlmProvider.GPT).answer(answer(
				concept("교착 상태", "understood", evidence(m.get(0), "user_explanation"))));
		analyzed(token, courseId).andExpect(status().isOk())
				.andExpect(jsonPath("$.data.concepts[?(@.concept == '교착 상태')].mastery.history[*]", hasSize(1)));
		int first = count("concept_mastery");
		assertThat(first).isEqualTo(3); // 과목 키워드 3개마다 첫 기록

		// 다시 열어도 값이 같으면 새로 쌓지 않는다
		mockMvc.perform(get("/api/analysis/courses/" + courseId + "/runs/latest")
						.header(HttpHeaders.AUTHORIZATION, bearer(token)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.run.concepts[?(@.concept == '교착 상태')].mastery.history[*].level")
						.value(contains("insufficient_evidence")))
				.andExpect(jsonPath("$.data.run.concepts[?(@.concept == '교착 상태')].mastery.history[*].conversationCount")
						.value(contains(1)));
		assertThat(count("concept_mastery")).isEqualTo(first);

		// 근거가 바뀌면(여기서는 기록의 대화 수를 직접 바꿔 다른 값으로 만든다) 한 줄 더 남긴다
		jdbcTemplate.update("update concept_mastery set conversation_count = 0 where concept_key = '교착 상태'");
		mockMvc.perform(get("/api/analysis/courses/" + courseId + "/runs/latest")
						.header(HttpHeaders.AUTHORIZATION, bearer(token)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.run.concepts[?(@.concept == '교착 상태')].mastery.history[*]", hasSize(2)));
		assertThat(count("concept_mastery")).isEqualTo(first + 1);
	}

	@Test
	void 분석이_끝날_때와_최근_분석_확인이_겹쳐도_숙련도를_한_번만_기록한다() throws Exception {
		models.get(LlmProvider.GPT).answer(answer(
				concept("교착 상태", "understood", evidence(m.get(0), "user_explanation"))));
		long runId = runId(analyzed(token, courseId).andExpect(status().isOk()));
		Long user = userId("me@example.com");
		// 기록이 아직 없는 때로 돌려 놓고, 백그라운드 저장과 화면의 runs/latest 확인처럼 여러 곳이 동시에 기록하게 한다
		jdbcTemplate.update("delete from concept_mastery");
		AnalysisRunResponse run = queryService.getRun(user, runId);
		int writers = 6;
		CountDownLatch ready = new CountDownLatch(writers);
		CountDownLatch go = new CountDownLatch(1);
		ExecutorService pool = Executors.newFixedThreadPool(writers);
		try {
			List<Future<?>> done = new ArrayList<>();
			for (int i = 0; i < writers; i++) {
				done.add(pool.submit(() -> {
					ready.countDown();
					go.await();
					return masteryHistoryService.recordAndAttach(user, run);
				}));
			}
			ready.await();
			go.countDown();
			for (Future<?> future : done) {
				future.get(30, TimeUnit.SECONDS);
			}
		} finally {
			pool.shutdownNow();
		}

		assertThat(count("concept_mastery")).isEqualTo(3); // 과목 키워드 3개마다 한 줄
	}

	// ---------- 모델이 모두 실패한 분석·진행 중인 분석 (#209, #214) ----------

	@Test
	void 세_모델이_모두_실패하면_이전_결과를_덮지_않고_실패를_따로_알린다() throws Exception {
		for (LlmProvider provider : LlmProvider.values()) {
			models.get(provider).answer(answer(
					concept("교착 상태", "understood", evidence(m.get(0), "user_explanation"))));
		}
		long good = runId(analyzed(token, courseId).andExpect(status().isOk()));
		int recorded = count("concept_mastery");

		failAll(LlmException.Code.AUTH_FAILED);
		long failed = runId(analyzed(token, courseId).andExpect(status().isOk())
				.andExpect(jsonPath("$.data.status").value("failed")));

		latest(token, courseId)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.run.id").value(good))
				.andExpect(jsonPath("$.data.run.status").value("completed"))
				.andExpect(jsonPath("$.data.run.concepts[?(@.concept == '교착 상태')].comparison.outcome")
						.value("unanimous"))
				.andExpect(jsonPath("$.data.lastAttempt.runId").value(failed))
				.andExpect(jsonPath("$.data.lastAttempt.status").value("failed"))
				.andExpect(jsonPath("$.data.lastAttempt.startedAt").exists())
				.andExpect(jsonPath("$.data.lastAttempt.finishedAt").exists())
				.andExpect(jsonPath("$.data.lastAttempt.message")
						.value("연결된 모델 3개가 모두 결과를 주지 못했어요. API 키가 맞지 않아 부르지 못했어요."));
		// 모델 장애로 생긴 변화는 숙련도 기록에 남기지 않는다
		assertThat(count("concept_mastery")).isEqualTo(recorded);
		// 제공사가 시간 초과에도 요금을 매길 수 있어 실패한 시도도 24시간 횟수에 센다
		assertThat(jdbcTemplate.queryForObject("select count(*) from user_ai_usage where kind = 'ANALYSIS_RUN'",
				Integer.class)).isEqualTo(2);
	}

	@Test
	void 처음_분석이_모두_실패하면_결과_없이_실패만_알린다() throws Exception {
		models.get(LlmProvider.GPT).respond(request -> {
			throw new LlmException(LlmException.Code.AUTH_FAILED, "401");
		});
		analyzed(token, courseId).andExpect(status().isOk()).andExpect(jsonPath("$.data.status").value("failed"));

		latest(token, courseId)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.run").doesNotExist())
				.andExpect(jsonPath("$.data.lastAttempt.status").value("failed"))
				.andExpect(jsonPath("$.data.lastAttempt.message")
						.value("연결된 모델이 결과를 주지 못했어요. API 키가 맞지 않아 부르지 못했어요."));
		assertThat(count("concept_mastery")).isZero();
	}

	@Test
	void 분석_중이면_진행_중인_시도를_알리고_오래_멈춘_시도는_끝나지_못한_것으로_본다() throws Exception {
		models.get(LlmProvider.GPT).answer(answer(concept("교착 상태", "insufficient_evidence")));
		long good = runId(analyzed(token, courseId).andExpect(status().isOk()));
		LocalDateTime now = LocalDateTime.now(clock);
		insertRunning(now.minusSeconds(30));

		latest(token, courseId)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.run.id").value(good))
				.andExpect(jsonPath("$.data.lastAttempt.status").value("running"))
				.andExpect(jsonPath("$.data.lastAttempt.startedAt").exists())
				.andExpect(jsonPath("$.data.lastAttempt.finishedAt").doesNotExist())
				.andExpect(jsonPath("$.data.lastAttempt.message").doesNotExist());

		// runningTimeout(10분)이 지나도 RUNNING이면 서버가 중간에 멈춘 것: 진행 중으로 보이지 않게 한다
		jdbcTemplate.update("update analysis_run set created_at = ? where status = 'RUNNING'", now.minusMinutes(11));
		latest(token, courseId)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.run.id").value(good))
				.andExpect(jsonPath("$.data.lastAttempt.status").value("failed"))
				.andExpect(jsonPath("$.data.lastAttempt.message").value("분석이 제시간에 끝나지 않아 결과를 받지 못했어요."));
	}

	@Test
	void 분석_실행기는_스프링_기본_실행기를_대신하지_않는다() {
		// 대신하면 나중에 @Async 같은 일이 분석 자리(run-threads)를 몰래 차지해 분석이 503으로 거절될 수 있다
		assertThat(applicationContext.containsBean("applicationTaskExecutor")).isTrue();
	}

	@Test
	void 서버가_켜질_때_남아_있던_진행_중_분석은_끝나지_못한_것으로_바꾼다() throws Exception {
		LocalDateTime now = LocalDateTime.now(clock);
		insertRunning(now.minusSeconds(30));

		assertThat(recovery.recover(now)).isEqualTo(1);
		latest(token, courseId)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.lastAttempt.status").value("failed"))
				.andExpect(jsonPath("$.data.lastAttempt.finishedAt").exists());
		// 진행 중으로 남지 않으므로 새 분석을 막지 않는다
		models.get(LlmProvider.GPT).answer(answer(concept("교착 상태", "insufficient_evidence")));
		analyzed(token, courseId).andExpect(status().isOk()).andExpect(jsonPath("$.data.status").value("completed"));

		// 켜진 뒤에 시작한 분석은 건드리지 않는다
		insertRunning(now.plusMinutes(1));
		assertThat(recovery.recover(now)).isZero();
	}

	@Test
	void 처음_분석이_진행_중이면_결과_없이_진행_중임을_알린다() throws Exception {
		insertRunning(LocalDateTime.now(clock));

		latest(token, courseId)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.run").doesNotExist())
				.andExpect(jsonPath("$.data.lastAttempt.status").value("running"));
	}

	@Test
	void 일부_모델이_실패한_분석에서_대화_근거만_바뀌면_숙련도_기록을_남기지_않는다() throws Exception {
		models.get(LlmProvider.GPT).answer(answer(
				concept("교착 상태", "understood", evidence(m.get(0), "user_explanation"))));
		models.get(LlmProvider.CLAUDE).answer(answer(
				concept("교착 상태", "understood", evidence(m.get(0), "user_explanation"))));
		analyzed(token, courseId).andExpect(status().isOk()).andExpect(jsonPath("$.data.status").value("completed"));
		int recorded = count("concept_mastery");

		// GPT가 빠지고 Claude만 근거 없이 판단: 대화 수가 1 → 0이 되지만 모델이 빠져서일 수 있다
		models.get(LlmProvider.GPT).respond(request -> {
			throw new LlmException(LlmException.Code.AUTH_FAILED, "401");
		});
		models.get(LlmProvider.CLAUDE).answer(answer(concept("교착 상태", "insufficient_evidence")));
		analyzed(token, courseId).andExpect(status().isOk())
				.andExpect(jsonPath("$.data.status").value("partial"))
				.andExpect(jsonPath("$.data.concepts[?(@.concept == '교착 상태')].mastery.conversationCount").value(0));
		latest(token, courseId).andExpect(status().isOk());
		assertThat(count("concept_mastery")).isEqualTo(recorded);
	}

	private void insertRunning(LocalDateTime createdAt) {
		jdbcTemplate.update("insert into analysis_run (user_id, course_id, status, prompt_version, conversation_count,"
				+ " message_count, truncated_message_count, input_chars, created_at) values (?, ?, 'RUNNING', 'v', 1, 1, 0,"
				+ " 1, ?)", userId("me@example.com"), courseId, createdAt);
	}


	// ---------- 하루 AI 호출 몫 (app.ai-daily-limit.user-calls) ----------

	@Test
	void 분석은_부른_모델_수만큼_사용자_몫에서_센다() throws Exception {
		answerAllInsufficient();

		analyzed(token, courseId).andExpect(status().isOk());

		assertThat(userCallsToday(userId("me@example.com"))).isEqualTo(3);
	}

	@Test
	void 사용자_몫이_모델_수만큼_남지_않으면_429이고_분석을_시작하지_않는다() throws Exception {
		answerAllInsufficient();
		// 테스트 설정의 몫은 1,000,000(TestLlm). 두 번만 남겨 두면 모델 세 개를 부를 수 없다
		fillUserCalls(userId("me@example.com"), 1_000_000 - 2);

		run(token, courseId)
				.andExpect(status().isTooManyRequests())
				.andExpect(jsonPath("$.message").value(AiCallQuota.USER_EXHAUSTED_MESSAGE));

		assertThat(count("analysis_run")).isZero();
		assertThat(models.get(LlmProvider.GPT).requests()).isEmpty();
	}

	// ---------- 학습 피드백 ----------

	@Test
	void 피드백은_남기고_바꾸고_취소할_수_있고_AI_판단은_그대로다() throws Exception {
		models.get(LlmProvider.GPT).answer(answer(
				concept("교착 상태", "understood", evidence(m.get(0), "user_explanation")),
				concept("페이징", "not_understood", evidence(m.get(2), "user_question"))));
		long runId = runId(analyzed(token, courseId));

		String created = saveFeedback(token, courseId, " 교착  상태 ", "already_know", "시험 범위라 이미 봤어요", runId)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.concept").value("교착 상태"))
				.andExpect(jsonPath("$.data.feedback").value("already_know"))
				.andExpect(jsonPath("$.data.nextAction").value("confirm_quiz"))
				.andExpect(jsonPath("$.data.analysisRunId").value(runId))
				.andReturn().getResponse().getContentAsString();
		long feedbackId = ((Number) JsonPath.read(created, "$.data.id")).longValue();

		mockMvc.perform(get("/api/analysis/runs/" + runId).header(HttpHeaders.AUTHORIZATION, bearer(token)))
				.andExpect(jsonPath("$.data.concepts[?(@.concept == '교착 상태')].recommendConfirmQuiz").value(true))
				.andExpect(jsonPath("$.data.concepts[?(@.concept == '교착 상태')].feedback.comment")
						.value("시험 범위라 이미 봤어요"))
				.andExpect(jsonPath("$.data.concepts[?(@.concept == '교착 상태')].comparison.status").value("understood"));

		// 더 공부할래요로 바꾸면 같은 피드백이 바뀌고 추천 순서가 맨 앞으로 온다. AI 판단은 그대로다
		saveFeedback(token, courseId, "교착 상태", "want_to_study", null, null)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.id").value(feedbackId))
				.andExpect(jsonPath("$.data.nextAction").value("prioritize_study"))
				.andExpect(jsonPath("$.data.comment").doesNotExist());
		mockMvc.perform(get("/api/analysis/runs/" + runId).header(HttpHeaders.AUTHORIZATION, bearer(token)))
				.andExpect(jsonPath("$.data.concepts[0].concept").value("교착 상태"))
				.andExpect(jsonPath("$.data.concepts[0].studyOrder").value(1))
				.andExpect(jsonPath("$.data.concepts[0].comparison.status").value("understood"))
				.andExpect(jsonPath("$.data.concepts[0].judgments[0].status").value("understood"))
				.andExpect(jsonPath("$.data.concepts[0].recommendConfirmQuiz").value(false));
		mockMvc.perform(get("/api/analysis/courses/" + courseId + "/feedback")
						.header(HttpHeaders.AUTHORIZATION, bearer(token)))
				.andExpect(jsonPath("$.data", hasSize(1)));

		mockMvc.perform(delete("/api/analysis/feedback/" + feedbackId).header(HttpHeaders.AUTHORIZATION, bearer(token)))
				.andExpect(status().isOk());
		assertThat(count("concept_feedback")).isZero();
		mockMvc.perform(get("/api/analysis/runs/" + runId).header(HttpHeaders.AUTHORIZATION, bearer(token)))
				.andExpect(jsonPath("$.data.concepts[0].concept").value("페이징"));
	}

	@Test
	void 피드백_입력과_소유를_확인한다() throws Exception {
		String other = signupAndLogin("other@example.com", true);
		long otherCourse = createCourse(other, "자료구조", List.of("트리"));
		long feedbackId = ((Number) JsonPath.read(saveFeedback(other, otherCourse, "트리", "want_to_study", null, null)
				.andReturn().getResponse().getContentAsString(), "$.data.id")).longValue();

		saveFeedback(token, courseId, "세마포어", "already_know", null, null)
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message").value("과목 키워드에 있는 개념만 고를 수 있어요."));
		saveFeedback(token, courseId, "교착 상태", "maybe", null, null).andExpect(status().isBadRequest());
		saveFeedback(token, courseId, "교착 상태", "already_know", "가".repeat(201), null)
				.andExpect(status().isBadRequest());
		saveFeedback(token, otherCourse, "트리", "already_know", null, null).andExpect(status().isNotFound());
		saveFeedback(token, courseId, "교착 상태", "already_know", null, 9_999_999L).andExpect(status().isNotFound());
		mockMvc.perform(delete("/api/analysis/feedback/" + feedbackId).header(HttpHeaders.AUTHORIZATION, bearer(token)))
				.andExpect(status().isNotFound());
		assertThat(count("concept_feedback")).isEqualTo(1);
	}

	// ---------- 도우미 ----------

	private static String answer(Map<?, ?>... concepts) {
		try {
			return new ObjectMapper().writeValueAsString(Map.of("concepts", List.of(concepts)));
		} catch (Exception e) {
			throw new IllegalStateException(e);
		}
	}

	@SafeVarargs
	private static Map<String, Object> concept(String name, String status, Map<String, Object>... evidence) {
		Map<String, Object> concept = new HashMap<>();
		concept.put("concept", name);
		concept.put("status", status);
		// 가변 인자 배열을 다른 메서드에 넘기지 않고 원소만 꺼내 담는다(@SafeVarargs가 안전하다는 근거)
		List<Map<String, Object>> evidenceList = new ArrayList<>();
		for (Map<String, Object> item : evidence) {
			evidenceList.add(item);
		}
		concept.put("evidence", evidenceList);
		concept.put("reason", name + " 판단 이유");
		concept.put("needsCheck", "");
		concept.put("recommendedActivity", name + " 다시 정리하기");
		return concept;
	}

	private static Map<String, Object> evidence(long messageId, String kind) {
		return Map.of("messageId", messageId, "kind", kind, "note", "근거 설명");
	}

	// 학습 행동을 붙인 근거 (concept-analysis-v2)
	private static Map<String, Object> evidence(long messageId, String kind, String behavior) {
		return Map.of("messageId", messageId, "kind", kind, "note", "근거 설명", "behavior", behavior);
	}

	private void answerAllInsufficient() {
		String insufficient = answer(concept("교착 상태", "insufficient_evidence"),
				concept("페이징", "insufficient_evidence"), concept("스케줄링", "insufficient_evidence"));
		for (LlmProvider provider : LlmProvider.values()) {
			models.get(provider).answer(insufficient);
		}
	}

	private LocalDate seoulToday() {
		return LocalDate.now(clock.withZone(ZoneId.of("Asia/Seoul")));
	}

	private void fillUserCalls(Long user, int count) {
		jdbcTemplate.update("DELETE FROM user_ai_call_daily WHERE user_id = ?", user);
		jdbcTemplate.update("INSERT INTO user_ai_call_daily (user_id, usage_date, call_count) VALUES (?, ?, ?)",
				user, seoulToday(), count);
	}

	private int userCallsToday(Long user) {
		List<Integer> counts = jdbcTemplate.queryForList(
				"SELECT call_count FROM user_ai_call_daily WHERE user_id = ? AND usage_date = ?", Integer.class,
				user, seoulToday());
		return counts.isEmpty() ? 0 : counts.get(0);
	}

	private ResultActions run(String accessToken, long course) throws Exception {
		return mockMvc.perform(post("/api/analysis/courses/" + course + "/runs")
				.header(HttpHeaders.AUTHORIZATION, bearer(accessToken)));
	}

	// 분석을 시작하고(202, 진행 중) 그 분석 결과를 다시 읽는다. 테스트는 실행을 같은 스레드에서 돌리므로(TestLlm)
	// 시작 응답을 받았을 때 이미 끝나 있다. 백그라운드 실행은 AnalysisBackgroundApiTest가 본다
	private ResultActions analyzed(String accessToken, long course) throws Exception {
		String body = run(accessToken, course)
				.andExpect(status().isAccepted())
				.andExpect(jsonPath("$.data.status").value("running"))
				.andExpect(jsonPath("$.data.startedAt").exists())
				.andReturn().getResponse().getContentAsString();
		long runId = ((Number) JsonPath.read(body, "$.data.runId")).longValue();
		return mockMvc.perform(get("/api/analysis/runs/" + runId).header(HttpHeaders.AUTHORIZATION, bearer(accessToken)));
	}

	private ResultActions latest(String accessToken, long course) throws Exception {
		return mockMvc.perform(get("/api/analysis/courses/" + course + "/runs/latest")
				.header(HttpHeaders.AUTHORIZATION, bearer(accessToken)));
	}

	// 세 모델 모두 같은 오류를 돌려준다
	private void failAll(LlmException.Code code) {
		for (LlmProvider provider : LlmProvider.values()) {
			models.get(provider).respond(request -> {
				throw new LlmException(code, code.name());
			});
		}
	}

	private long runId(ResultActions result) throws Exception {
		return ((Number) JsonPath.read(result.andReturn().getResponse().getContentAsString(), "$.data.id")).longValue();
	}

	private ResultActions saveFeedback(String accessToken, long course, String concept, String feedback,
			String comment, Long runId) throws Exception {
		Map<String, Object> body = new HashMap<>();
		body.put("concept", concept);
		body.put("feedback", feedback);
		body.put("comment", comment);
		body.put("analysisRunId", runId);
		return mockMvc.perform(put("/api/analysis/courses/" + course + "/feedback")
				.header(HttpHeaders.AUTHORIZATION, bearer(accessToken))
				.contentType(MediaType.APPLICATION_JSON)
				.content(objectMapper.writeValueAsString(body)));
	}

	private void consent(String accessToken, boolean value) throws Exception {
		mockMvc.perform(patch("/api/users/me/consents").header(HttpHeaders.AUTHORIZATION, bearer(accessToken))
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(Map.of("aiAnalysis", value))))
				.andExpect(status().isOk());
	}

	private void importConversation(String accessToken, long course, String clientId, String title,
			List<String> messages) throws Exception {
		Map<String, Object> conversation = new HashMap<>();
		conversation.put("clientId", clientId);
		conversation.put("source", "chatgpt");
		conversation.put("title", title);
		conversation.put("messages", messages.stream().map(line -> {
			int split = line.indexOf(':');
			return Map.of("role", line.substring(0, split), "text", line.substring(split + 1));
		}).toList());
		mockMvc.perform(post("/api/conversations")
						.header(HttpHeaders.AUTHORIZATION, bearer(accessToken))
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(Map.of(
								"importId", UUID.randomUUID().toString(), "requestIndex", 1, "requestCount", 1,
								"courseId", course, "conversations", List.of(conversation)))))
				.andExpect(status().isCreated());
	}

	private long createCourse(String accessToken, String name, List<String> keywords) throws Exception {
		return TestApi.createCourse(mockMvc, objectMapper, accessToken, name, keywords);
	}

	private Long userId(String email) {
		return jdbcTemplate.queryForObject("select id from users where email = ?", Long.class, email);
	}

	private int count(String table) {
		return jdbcTemplate.queryForObject("select count(*) from " + table, Integer.class);
	}

	private String signupAndLogin(String email, boolean agreedAiAnalysis) throws Exception {
		return TestApi.signupAndLogin(mockMvc, objectMapper, email, Map.of("agreedAiAnalysis", agreedAiAnalysis));
	}
}
