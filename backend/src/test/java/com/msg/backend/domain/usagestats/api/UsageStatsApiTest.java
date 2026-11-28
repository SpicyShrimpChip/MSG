package com.msg.backend.domain.usagestats.api;

import static com.msg.backend.support.TestApi.bearer;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.msg.backend.domain.auth.dao.RefreshTokenRepository;
import com.msg.backend.domain.usagestats.application.ClientFailureService;
import com.msg.backend.domain.usagestats.application.UsageStatsCleanup;
import com.msg.backend.domain.user.dao.UserRepository;
import com.msg.backend.global.llm.LlmProvider;
import com.msg.backend.support.FakeLlmClients;
import com.msg.backend.support.IntegrationTest;
import com.msg.backend.support.TestApi;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

/**
 * 익명 사용 통계: AI 호출 통계(ai_call_stat)와 화면의 요청 실패 기록(client_request_failure).
 * 둘 다 사용자와 연결하지 않아 탈퇴해도 남는다.
 */
@IntegrationTest
class UsageStatsApiTest {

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
	private java.time.Clock clock;
	@Autowired
	private UsageStatsCleanup cleanup;

	private String token;

	@BeforeEach
	void setUp() throws Exception {
		models.resetAll();
		refreshTokenRepository.deleteAllInBatch();
		userRepository.deleteAllInBatch();
		jdbcTemplate.update("delete from ai_call_stat");
		jdbcTemplate.update("delete from client_request_failure");
		token = TestApi.signupAndLogin(mockMvc, objectMapper, "me@example.com", Map.of("agreedAiAnalysis", true));
	}

	@Test
	void AI를_부르면_기능별_통계가_남고_탈퇴해도_지워지지_않는다() throws Exception {
		models.get(LlmProvider.GPT).answer(ANSWER);
		long courseId = courseWithConversation();

		mockMvc.perform(post("/api/analysis/courses/" + courseId + "/runs")
				.header(HttpHeaders.AUTHORIZATION, bearer(token)));

		Map<String, Object> row = waitForOneRow();
		assertThat(row.get("feature")).isEqualTo("ANALYSIS");
		assertThat(row.get("provider")).isEqualTo("GPT");
		assertThat(row.get("model")).isEqualTo("fake-gpt");
		assertThat(row.get("outcome")).isEqualTo("SUCCEEDED");
		assertThat(((Number) row.get("attempts")).intValue()).isEqualTo(1);
		assertThat(((Number) row.get("input_tokens")).intValue()).isEqualTo(100);
		// 누구의 호출인지 남기지 않는다
		assertThat(jdbcTemplate.queryForObject("select count(*) from information_schema.columns"
				+ " where lower(table_name) = 'ai_call_stat' and lower(column_name) like '%user%'", Integer.class))
				.isZero();

		refreshTokenRepository.deleteAllInBatch();
		userRepository.deleteAllInBatch();
		assertThat(jdbcTemplate.queryForObject("select count(*) from ai_call_stat", Integer.class)).isEqualTo(1);
	}

	@Test
	void 화면이_알려_준_요청_실패는_숫자_id를_지운_경로로_남긴다() throws Exception {
		failure(token, Map.of("method", "POST", "path", "/api/analysis/courses/12/runs", "status", 504, "kind", "SERVER",
				"elapsedMs", 120_000, "mobile", true)).andExpect(status().isOk());

		Map<String, Object> row = jdbcTemplate.queryForMap("select * from client_request_failure");
		assertThat(row.get("method")).isEqualTo("POST");
		assertThat(row.get("path")).isEqualTo("/api/analysis/courses/{id}/runs");
		assertThat(((Number) row.get("status")).intValue()).isEqualTo(504);
		assertThat(row.get("kind")).isEqualTo("SERVER");
		assertThat(((Number) row.get("elapsed_ms")).longValue()).isEqualTo(120_000L);
		assertThat(row.get("mobile")).isEqualTo(true);
		assertThat(jdbcTemplate.queryForObject("select count(*) from information_schema.columns"
				+ " where lower(table_name) = 'client_request_failure' and lower(column_name) like '%user%'",
				Integer.class)).isZero();
	}

	@Test
	void 요청_실패_기록은_로그인한_사용자만_정해진_값으로_보낼_수_있다() throws Exception {
		Map<String, Object> ok = Map.of("method", "GET", "path", "/api/materials", "status", 0, "kind", "NETWORK",
				"elapsedMs", 10, "mobile", false);
		mockMvc.perform(post("/api/client-failures").contentType(MediaType.APPLICATION_JSON)
				.content(objectMapper.writeValueAsString(ok))).andExpect(status().isUnauthorized());
		failure(token, withValue(ok, "path", "https://example.com/x")).andExpect(status().isBadRequest());
		failure(token, withValue(ok, "kind", "OTHER")).andExpect(status().isBadRequest());
		failure(token, withValue(ok, "method", "TRACE")).andExpect(status().isBadRequest());
		failure(token, withValue(ok, "status", 700)).andExpect(status().isBadRequest());
		failure(token, withValue(ok, "elapsedMs", -1)).andExpect(status().isBadRequest());
		failure(token, withValue(ok, "path", "/api/" + "a".repeat(200))).andExpect(status().isBadRequest());

		assertThat(jdbcTemplate.queryForObject("select count(*) from client_request_failure", Integer.class)).isZero();
	}

	@Test
	void 하루_상한을_넘은_요청_실패는_받기만_하고_남기지_않는다() throws Exception {
		for (int i = 0; i < ClientFailureService.DAILY_LIMIT; i++) {
			jdbcTemplate.update("insert into client_request_failure (method, path, status, kind, elapsed_ms, mobile,"
					+ " created_at) values ('GET', '/api/x', 0, 'NETWORK', 1, false, ?)", java.time.LocalDateTime.now(clock));
		}

		failure(token, Map.of("method", "GET", "path", "/api/materials", "status", 0, "kind", "NETWORK",
				"elapsedMs", 10, "mobile", false)).andExpect(status().isOk());

		assertThat(jdbcTemplate.queryForObject("select count(*) from client_request_failure", Integer.class))
				.isEqualTo(ClientFailureService.DAILY_LIMIT);
	}

	@Test
	void 보관_기간이_지난_통계는_주기_작업이_지운다() {
		java.time.LocalDateTime now = java.time.LocalDateTime.now(clock);
		jdbcTemplate.update("insert into ai_call_stat (feature, provider, outcome, attempts, latency_ms, created_at)"
				+ " values ('GENERATION', 'GPT', 'SUCCEEDED', 1, 10, ?), ('GENERATION', 'GPT', 'SUCCEEDED', 1, 10, ?)",
				now.minusDays(91), now.minusDays(1));
		jdbcTemplate.update("insert into client_request_failure (method, path, status, kind, elapsed_ms, mobile,"
				+ " created_at) values ('GET', '/api/x', 0, 'NETWORK', 1, false, ?), ('GET', '/api/x', 0, 'NETWORK', 1,"
				+ " false, ?)", now.minusDays(91), now.minusDays(1));

		cleanup.purgeOld();

		assertThat(jdbcTemplate.queryForObject("select count(*) from ai_call_stat", Integer.class)).isEqualTo(1);
		assertThat(jdbcTemplate.queryForObject("select count(*) from client_request_failure", Integer.class))
				.isEqualTo(1);
	}

	private org.springframework.test.web.servlet.ResultActions failure(String accessToken, Map<String, Object> body)
			throws Exception {
		return mockMvc.perform(post("/api/client-failures")
				.header(HttpHeaders.AUTHORIZATION, bearer(accessToken))
				.contentType(MediaType.APPLICATION_JSON)
				.content(objectMapper.writeValueAsString(body)));
	}

	private static Map<String, Object> withValue(Map<String, Object> base, String key, Object value) {
		Map<String, Object> copy = new java.util.HashMap<>(base);
		copy.put(key, value);
		return copy;
	}

	// 모델 호출은 모델 스레드에서 끝난 뒤 남기므로 잠깐 기다린다
	private Map<String, Object> waitForOneRow() throws InterruptedException {
		long until = System.currentTimeMillis() + 5_000;
		while (System.currentTimeMillis() < until) {
			List<Map<String, Object>> rows = jdbcTemplate.queryForList("select * from ai_call_stat");
			if (!rows.isEmpty()) {
				assertThat(rows).hasSize(1);
				return rows.get(0);
			}
			Thread.sleep(20);
		}
		throw new AssertionError("ai_call_stat에 줄이 남지 않았다");
	}

	private long courseWithConversation() throws Exception {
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
