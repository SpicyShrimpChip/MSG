package com.msg.backend.domain.auth.application;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * 구글 로그인 (app.oauth.google). 키는 환경변수(GOOGLE_CLIENT_ID·GOOGLE_CLIENT_SECRET·GOOGLE_REDIRECT_URI)로만 받는다.
 * 셋 중 하나라도 비면 구글 로그인을 끈다(로컬·테스트·CI).
 *
 * @param clientId     OAuth 클라이언트 ID
 * @param clientSecret OAuth 클라이언트 보안 비밀번호
 * @param redirectUri  구글 콘솔에 등록한 승인된 리디렉션 URI (사용자 주소의 /api/auth/google/callback)
 * @param authBaseUrl  로그인·동의 화면 서버 (accounts.google.com)
 * @param tokenBaseUrl 토큰 발급·폐기 서버 (oauth2.googleapis.com)
 * @param apiBaseUrl   사용자 정보 서버 (openidconnect.googleapis.com)
 * @param timeout      구글 응답을 기다리는 시간
 */
@ConfigurationProperties(prefix = "app.oauth.google")
public record GoogleProperties(String clientId, String clientSecret, String redirectUri, String authBaseUrl,
		String tokenBaseUrl, String apiBaseUrl, Duration timeout) {

	public GoogleProperties {
		if (timeout == null || timeout.isNegative() || timeout.isZero()) {
			timeout = Duration.ofSeconds(5);
		}
	}

	public boolean enabled() {
		return hasText(clientId) && hasText(clientSecret) && hasText(redirectUri);
	}

	private static boolean hasText(String value) {
		return value != null && !value.isBlank();
	}
}
