package com.msg.backend.domain.analysis.api;

import static com.msg.backend.support.TestApi.bearer;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.jayway.jsonpath.JsonPath;
import com.msg.backend.domain.analysis.application.MasteryHistoryService;
import com.msg.backend.domain.auth.dao.RefreshTokenRepository;
import com.msg.backend.domain.user.dao.UserRepository;
import com.msg.backend.global.llm.ModelInvoker;
import com.msg.backend.global.llm.LlmProvider;
import com.msg.backend.global.llm.LlmResponse;
import com.msg.backend.support.FakeLlmClients;
import com.msg.backend.support.IntegrationTest;
import com.msg.backend.support.TestApi;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.task.TaskExecutor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/**
 * 분석 실행을 실제 백그라운드 스레드에서 돌린다(다른 통합 테스트는 TestLlm이 같은 스레드에서 돌린다).
 * 실행 스레드를 1개, 대기열을 0으로 두어 몰린 요청이 거절되는 경우도 본다.
 * 설정이 달라 스프링 컨텍스트를 따로 띄우므로, 끝나면 닫아 DB 연결을 돌려준다(pgTest는 PostgreSQL 연결 수 한도에 걸린다).
 */
@IntegrationTest
@DirtiesContext
@TestPropertySource(properties = {"app.analysis.background=true", "app.analysis.run-threads=1",
		"app.analysis.run-queue=0"})
class AnalysisBackgroundApiTest {

	private static final String ANSWER = "{\"concepts\":[{\"concept\":\"교착 상태\",\"status\":\"insufficient_evidence\","
			+ "\"evidence\":[],\"reason\":\"근거 없음\",\"needsCheck\":\"\",\"recommendedActivity\":\"정리하기\"}]}";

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
	@Qualifier("analysisRunExecutor")
	private TaskExecutor runExecutor;
	@MockitoSpyBean
	private MasteryHistoryService masteryHistoryService;
	@MockitoSpyBean
	private ModelInvoker modelInvoker;

	// 모델이 답하기 전에 멈춰 서는 문
	private CountDownLatch entered;
	private CountDownLatch release;

	@BeforeEach
	void setUp() {
		models.resetAll();
		refreshTokenRepository.deleteAllInBatch();
		userRepository.deleteAllInBatch();
		entered = new CountDownLatch(1);
		release = new CountDownLatch(1);
		models.get(LlmProvider.GPT).respond(request -> {
			entered.countDown();
			try {
				release.await(10, TimeUnit.SECONDS);
			} catch (InterruptedException e) {
				Thread.currentThread().interrupt();
			}
			return new LlmResponse(ANSWER, 100, 50);
		});
	}

	@AfterEach
	void tearDown() throws InterruptedException {
		release.countDown();
		// 다음 테스트가 회원을 지우기 전에 백그라운드 실행(숙련도 기록까지)이 끝나야 한다
		awaitIdle();
	}

	@Test
	void 실행_중_심각한_오류가_나도_분석을_진행_중으로_두지_않고_실패로_남긴다() throws Exception {
		// 메모리 부족 같은 Error는 RuntimeException이 아니라 따로 잡아야 한다 (안 잡으면 재시작할 때까지 "분석 중")
		doThrow(new StackOverflowError("테스트")).when(modelInvoker).invokeAsync(any(), any(), any(), any(), any());
		String token = signup("me@example.com");
		long courseId = courseWithConversation(token);

		String body = start(token, courseId).andExpect(status().isAccepted())
				.andReturn().getResponse().getContentAsString();
		long runId = ((Number) JsonPath.read(body, "$.data.runId")).longValue();
		awaitFinished(runId);

		assertThat(jdbcTemplate.queryForObject("select status from analysis_run where id = ?", String.class, runId))
				.isEqualTo("FAILED");
	}

	@Test
	void 숙련도_기록이_실패해도_이미_저장한_분석_결과는_그대로_둔다() throws Exception {
		doThrow(new IllegalStateException("기록 실패")).when(masteryHistoryService).recordAndAttach(any(), any());
		String token = signup("me@example.com");
		long courseId = courseWithConversation(token);

		String body = start(token, courseId).andExpect(status().isAccepted())
				.andReturn().getResponse().getContentAsString();
		long runId = ((Number) JsonPath.read(body, "$.data.runId")).longValue();
		release.countDown();
		awaitFinished(runId);
		awaitIdle();

		assertThat(jdbcTemplate.queryForObject("select status from analysis_run where id = ?", String.class, runId))
				.isEqualTo("COMPLETED");
	}

	@Test
	void 분석하기는_모델을_기다리지_않고_진행_중으로_돌려주고_끝나면_결과가_최근_분석이_된다() throws Exception {
		String token = signup("me@example.com");
		long courseId = courseWithConversation(token);

		String body = start(token, courseId)
				.andExpect(status().isAccepted())
				.andExpect(jsonPath("$.data.status").value("running"))
				.andReturn().getResponse().getContentAsString();
		long runId = ((Number) JsonPath.read(body, "$.data.runId")).longValue();
		assertThat(entered.await(5, TimeUnit.SECONDS)).isTrue();

		// 모델이 아직 답하지 않았다: 응답은 이미 왔고, 최근 분석은 진행 중인 시도로 보인다
		latest(token, courseId)
				.andExpect(jsonPath("$.data.run").doesNotExist())
				.andExpect(jsonPath("$.data.lastAttempt.runId").value(runId))
				.andExpect(jsonPath("$.data.lastAttempt.status").value("running"));

		release.countDown();
		awaitFinished(runId);
		latest(token, courseId)
				.andExpect(jsonPath("$.data.run.id").value(runId))
				.andExpect(jsonPath("$.data.run.status").value("completed"))
				.andExpect(jsonPath("$.data.lastAttempt").doesNotExist());
	}

	@Test
	void 실행할_자리가_없으면_503이고_시작하지_않은_것으로_되돌려_횟수도_세지_않는다() throws Exception {
		String first = signup("first@example.com");
		long firstCourse = courseWithConversation(first);
		String second = signup("second@example.com");
		long secondCourse = courseWithConversation(second);

		String body = start(first, firstCourse).andExpect(status().isAccepted())
				.andReturn().getResponse().getContentAsString();
		long firstRun = ((Number) JsonPath.read(body, "$.data.runId")).longValue();
		assertThat(entered.await(5, TimeUnit.SECONDS)).isTrue();

		start(second, secondCourse)
				.andExpect(status().isServiceUnavailable())
				.andExpect(jsonPath("$.message").value("지금 분석 요청이 몰려 있어요. 잠시 뒤 다시 시도해 주세요."));
		// 서버 사정으로 거절했으니 분석 기록도, 24시간 분석 횟수도 남기지 않는다
		mockMvc.perform(get("/api/analysis/courses/" + secondCourse + "/runs/latest")
						.header(HttpHeaders.AUTHORIZATION, bearer(second)))
				.andExpect(status().isNotFound());
		assertThat(jdbcTemplate.queryForObject("select count(*) from user_ai_usage u join users s on s.id = u.user_id"
				+ " where s.email = 'second@example.com' and u.kind = 'ANALYSIS_RUN'", Integer.class)).isZero();
		assertThat(jdbcTemplate.queryForObject("select count(*) from user_ai_usage u join users s on s.id = u.user_id"
				+ " where s.email = 'first@example.com' and u.kind = 'ANALYSIS_RUN'", Integer.class)).isEqualTo(1);

		release.countDown();
		awaitFinished(firstRun);
	}

	private void awaitIdle() throws InterruptedException {
		ThreadPoolTaskExecutor pool = (ThreadPoolTaskExecutor) runExecutor;
		long until = System.currentTimeMillis() + 10_000;
		while (pool.getActiveCount() > 0 && System.currentTimeMillis() < until) {
			Thread.sleep(20);
		}
		assertThat(pool.getActiveCount()).as("분석 실행 스레드가 10초 안에 끝나야 한다").isZero();
	}

	private void awaitFinished(long runId) throws InterruptedException {
		long until = System.currentTimeMillis() + 10_000;
		while (System.currentTimeMillis() < until) {
			String status = jdbcTemplate.queryForObject("select status from analysis_run where id = ?", String.class,
					runId);
			if (!"RUNNING".equals(status)) {
				return;
			}
			Thread.sleep(50);
		}
		throw new AssertionError("분석 " + runId + "이 10초 안에 끝나지 않았다");
	}

	private ResultActions start(String token, long courseId) throws Exception {
		return mockMvc.perform(post("/api/analysis/courses/" + courseId + "/runs")
				.header(HttpHeaders.AUTHORIZATION, bearer(token)));
	}

	private ResultActions latest(String token, long courseId) throws Exception {
		return mockMvc.perform(get("/api/analysis/courses/" + courseId + "/runs/latest")
						.header(HttpHeaders.AUTHORIZATION, bearer(token)))
				.andExpect(status().isOk());
	}

	private String signup(String email) throws Exception {
		return TestApi.signupAndLogin(mockMvc, objectMapper, email, Map.of("agreedAiAnalysis", true));
	}

	private long courseWithConversation(String token) throws Exception {
		long courseId = TestApi.createCourse(mockMvc, objectMapper, token, "운영체제", List.of("교착 상태"));
		Map<String, Object> conversation = Map.of("clientId", "c-1", "source", "chatgpt", "title", "운영체제 질문",
				"messages", List.of(Map.of("role", "user", "text", "교착 상태 조건이 뭐야?"),
						Map.of("role", "assistant", "text", "네 가지 조건이 있어요.")));
		mockMvc.perform(post("/api/conversations")
						.header(HttpHeaders.AUTHORIZATION, bearer(token))
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(Map.of(
								"importId", UUID.randomUUID().toString(), "requestIndex", 1, "requestCount", 1,
								"courseId", courseId, "conversations", List.of(conversation)))))
				.andExpect(status().isCreated());
		return courseId;
	}
}
