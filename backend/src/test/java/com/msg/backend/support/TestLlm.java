package com.msg.backend.support;

import java.util.Map;
import org.springframework.context.ApplicationContextInitializer;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.core.env.MapPropertySource;
import org.springframework.core.env.MutablePropertySources;
import org.springframework.test.context.support.TestPropertySourceUtils;

/**
 * 통합 테스트는 실제 AI 제공사를 부르지 않는다. 개발자 PC의 환경변수·backend/.env에 API 키가 있어도 비우고,
 * 분석은 FakeLlmClients(가짜 모델)로 돌린다. 다시 부르기 전 기다리는 시간도 없앤다.
 * 재가입 제한 키도 비운다(개발자 PC의 backend/.env에 키가 있으면 같은 이메일로 다시 가입하는 테스트가 409로 깨진다).
 * 재가입 제한 테스트는 @TestPropertySource로 키를 넣고, 그 값이 이긴다. 이메일 인증 스위치도 같은 이유로 끈다.
 */
public class TestLlm implements ApplicationContextInitializer<ConfigurableApplicationContext> {

	private static final String INLINED = TestPropertySourceUtils.INLINED_PROPERTIES_PROPERTY_SOURCE_NAME;

	@Override
	public void initialize(ConfigurableApplicationContext context) {
		context.getEnvironment().getPropertySources().addFirst(new MapPropertySource("testLlm", Map.of(
				"app.llm.openai.api-key", "",
				"app.llm.anthropic.api-key", "",
				"app.llm.gemini.api-key", "",
				"app.llm.retry-backoff", "0ms",
				// 개발자 PC에 Turnstile 비밀 키가 있어도 통합 테스트의 가입은 확인하지 않는다 (확인은 SignupBotCheckTest)
				"app.turnstile.secret-key", "",
				// 테스트 전체가 같은 날짜 줄을 같이 쓰므로 상한에 닿지 않게 크게 둔다 (상한 테스트는 줄을 직접 채운다)
				"app.ai-daily-limit.calls", "1000000",
				"app.ai-daily-limit.user-calls", "1000000")));
		MutablePropertySources sources = context.getEnvironment().getPropertySources();
		// 모든 가입·인증 코드 요청이 같은 IP(127.0.0.1)라 IP별 제한은 끈다. 제한 테스트는 @TestPropertySource로 켜고, 그 값이 이긴다.
		// 분석 실행은 같은 스레드에서 돌려 시작 응답 때 이미 끝나 있게 한다(백그라운드는 AnalysisBackgroundApiTest가 켠다).
		// 켜질 때 남은 진행 중 분석 정리도 끈다: 테스트 JVM 안에서 컨텍스트가 새로 뜰 때 다른 테스트의 행을 건드리지 않게
		MapPropertySource secrets = new MapPropertySource("testSecrets", Map.of("app.rejoin.hash-secret", "",
				"app.auth.signup-attempt.max-per-ip", "0", "app.auth.email-code-request.max-per-ip", "0",
				"app.analysis.background", "false",
				"app.analysis.recover-on-startup", "false",
				// 개발자 PC의 backend/.env에서 이메일 인증을 켜 두어도 테스트는 꺼진 상태로 시작한다(켜는 테스트는 SwitchableEmailVerificationPolicy)
				"app.email-verification.signup", "false",
				"app.email-verification.login", "false"));
		if (sources.contains(INLINED)) {
			sources.addAfter(INLINED, secrets);
		} else {
			sources.addFirst(secrets);
		}
	}
}
