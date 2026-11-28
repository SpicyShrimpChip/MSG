package com.msg.backend.global.llm;

import static org.assertj.core.api.Assertions.assertThat;

import com.msg.backend.support.FakeLlmClient;
import java.time.Clock;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

// 익명 AI 호출 통계: 실제로 제공사에 보낸 호출만, 기능 이름과 결과·걸린 시간·토큰을 남긴다 (사용자 정보는 넘기지 않는다)
class ModelInvokerStatsTest {

	private record Recorded(String feature, LlmProvider provider, ModelInvoker.Outcome outcome) {
	}

	private final List<Recorded> recorded = new CopyOnWriteArrayList<>();
	private final AiCallStats stats = (feature, client, outcome) -> recorded
			.add(new Recorded(feature, client.provider(), outcome));
	private final LlmProperties properties = new LlmProperties(Duration.ofSeconds(60), 1, Duration.ofMillis(1), null,
			null, null);
	private final ModelInvoker invoker = new ModelInvoker(properties, Clock.systemUTC(), AiCallQuota.UNLIMITED, stats);

	@AfterEach
	void tearDown() {
		invoker.shutdown();
	}

	@Test
	void 성공한_호출은_기능_이름과_함께_한_줄_남긴다() {
		FakeLlmClient client = new FakeLlmClient(LlmProvider.CLAUDE).answer("{}");

		invoker.invokeAsync(1L, client, request(), ModelInvoker.Lane.QUIZ, null, "SUMMARY").join();

		assertThat(recorded).singleElement().satisfies(row -> {
			assertThat(row.feature()).isEqualTo("SUMMARY");
			assertThat(row.provider()).isEqualTo(LlmProvider.CLAUDE);
			assertThat(row.outcome().response().inputTokens()).isEqualTo(100);
			assertThat(row.outcome().attempts()).isEqualTo(1);
		});
	}

	@Test
	void 기능_이름을_주지_않으면_스레드_묶음_이름으로_남긴다() {
		FakeLlmClient client = new FakeLlmClient(LlmProvider.GPT).answer("{}");

		invoker.invokeAsync(1L, client, request(), ModelInvoker.Lane.ANALYSIS, null).join();

		assertThat(recorded).singleElement().extracting(Recorded::feature).isEqualTo("ANALYSIS");
	}

	@Test
	void 실패한_호출도_다시_부른_횟수와_오류_종류를_남긴다() {
		FakeLlmClient client = new FakeLlmClient(LlmProvider.GEMINI).respond(request -> {
			throw new LlmException(LlmException.Code.SERVER_ERROR, "500");
		});

		invoker.invokeAsync(1L, client, request(), ModelInvoker.Lane.QUIZ, null, "GRADING").join();

		assertThat(recorded).singleElement().satisfies(row -> {
			assertThat(row.outcome().errorCode()).isEqualTo(LlmException.Code.SERVER_ERROR);
			assertThat(row.outcome().attempts()).isEqualTo(2);
		});
	}

	@Test
	void 하루_상한에_막혀_부르지_않은_호출은_남기지_않는다() {
		ModelInvoker limited = new ModelInvoker(properties, Clock.systemUTC(), new AiCallQuota() {
			@Override
			public boolean tryAcquire() {
				return false;
			}

			@Override
			public boolean hasRemaining() {
				return false;
			}
		}, stats);
		try {
			limited.invokeAsync(1L, new FakeLlmClient(LlmProvider.GPT).answer("{}"), request(),
					ModelInvoker.Lane.QUIZ, null, "GENERATION").join();
		} finally {
			limited.shutdown();
		}

		assertThat(recorded).isEmpty();
	}

	@Test
	void 통계를_남기다_실패해도_모델_결과는_그대로_돌려준다() {
		AiCallStats broken = (feature, client, outcome) -> {
			throw new IllegalStateException("DB 오류");
		};
		ModelInvoker withBroken = new ModelInvoker(properties, Clock.systemUTC(), AiCallQuota.UNLIMITED, broken);
		try {
			ModelInvoker.Outcome outcome = withBroken.invokeAsync(1L, new FakeLlmClient(LlmProvider.GPT).answer("{}"),
					request(), ModelInvoker.Lane.QUIZ, null, "GENERATION").join();

			assertThat(outcome.response()).isNotNull();
		} finally {
			withBroken.shutdown();
		}
	}

	private static LlmRequest request() {
		return new LlmRequest("system", "user", 100);
	}
}
