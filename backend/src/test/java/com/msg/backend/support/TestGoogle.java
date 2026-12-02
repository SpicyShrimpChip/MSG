package com.msg.backend.support;

import java.util.Map;
import org.springframework.context.ApplicationContextInitializer;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.context.event.ContextClosedEvent;
import org.springframework.core.env.MapPropertySource;
import org.springframework.core.env.MutablePropertySources;
import org.springframework.test.context.support.TestPropertySourceUtils;

/**
 * 통합 테스트의 구글 로그인은 가짜 구글 서버(FakeGoogleServer)로 돈다. 개발자 PC의 backend/.env에 실제 키가 있어도
 * 가짜 값으로 덮는다(TestKakao와 같은 방식). 키가 없을 때의 동작은 SocialAuthUnavailableTest가 값을 비워서 확인한다.
 */
public class TestGoogle implements ApplicationContextInitializer<ConfigurableApplicationContext> {

	public static final String CLIENT_ID = "test-google-client.apps.googleusercontent.com";
	public static final String CLIENT_SECRET = "test-google-secret";
	public static final String REDIRECT_URI = "http://localhost:5173/api/auth/google/callback";
	private static final String INLINED = TestPropertySourceUtils.INLINED_PROPERTIES_PROPERTY_SOURCE_NAME;

	@Override
	public void initialize(ConfigurableApplicationContext context) {
		FakeGoogleServer server = FakeGoogleServer.start();
		context.getBeanFactory().registerSingleton("fakeGoogleServer", server);
		context.addApplicationListener(event -> {
			if (event instanceof ContextClosedEvent) {
				server.close();
			}
		});
		MutablePropertySources sources = context.getEnvironment().getPropertySources();
		MapPropertySource fake = new MapPropertySource("testGoogle", Map.of(
				"app.oauth.google.client-id", CLIENT_ID,
				"app.oauth.google.client-secret", CLIENT_SECRET,
				"app.oauth.google.redirect-uri", REDIRECT_URI,
				"app.oauth.google.auth-base-url", server.baseUrl(),
				"app.oauth.google.token-base-url", server.baseUrl(),
				"app.oauth.google.api-base-url", server.baseUrl(),
				"app.oauth.google.timeout", "2s"));
		// 테스트 클래스가 @TestPropertySource로 값을 바꾸면 그 값이 이기게 한다(그 밖의 설정·backend/.env보다는 앞)
		if (sources.contains(INLINED)) {
			sources.addAfter(INLINED, fake);
		} else {
			sources.addFirst(fake);
		}
	}
}
