package com.msg.backend.domain.auth.application;

import com.fasterxml.jackson.databind.JsonNode;
import com.msg.backend.domain.auth.entity.SocialProvider;
import com.msg.backend.global.common.RestClients;
import java.time.Duration;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.util.UriComponentsBuilder;

/**
 * 구글 OAuth(OpenID Connect). 인가 코드로 토큰을 받아 사용자 정보(userinfo)를 읽는다. 범위는 openid·email·profile만.
 * 토큰은 저장하지 않고, 가입을 거절할 때만 그 토큰을 폐기해 구글 쪽 "연결된 앱"에 남지 않게 한다.
 * 탈퇴 때는 토큰이 없어 서버가 구글 연결을 끊을 수 없다(사용자가 구글 계정 설정에서 해제, 처리방침에 적는다).
 */
@Slf4j
@Component
public class GoogleClient implements SocialOAuthClient {

	static final String SCOPE = "openid email profile";
	// 구글 회원번호(sub)는 255자까지 허용되지만 실제로는 숫자 21자 안팎이다. 저장 칸(provider_user_id)보다 길면 받지 않는다
	private static final int MAX_SUB_LENGTH = 64;

	private final GoogleProperties properties;
	private final RestClient restClient;

	public GoogleClient(GoogleProperties properties) {
		this.properties = properties;
		this.restClient = RestClients.withTimeouts(Duration.ofSeconds(5), properties.timeout()).build();
	}

	@Override
	public SocialProvider provider() {
		return SocialProvider.GOOGLE;
	}

	@Override
	public boolean enabled() {
		return properties.enabled();
	}

	// 계정 고르기 화면을 늘 띄운다(브라우저에 구글 계정이 여러 개일 때 엉뚱한 계정으로 바로 가입되지 않게)
	@Override
	public String authorizeUrl(String state) {
		return UriComponentsBuilder.fromUriString(properties.authBaseUrl() + "/o/oauth2/v2/auth")
				.queryParam("response_type", "code")
				.queryParam("client_id", properties.clientId())
				.queryParam("redirect_uri", properties.redirectUri())
				.queryParam("scope", SCOPE)
				.queryParam("state", state)
				.queryParam("prompt", "select_account")
				.encode()
				.build()
				.toUriString();
	}

	@Override
	public SocialSignIn signIn(String code) {
		MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
		form.add("grant_type", "authorization_code");
		form.add("client_id", properties.clientId());
		form.add("client_secret", properties.clientSecret());
		form.add("redirect_uri", properties.redirectUri());
		form.add("code", code);
		try {
			JsonNode token = restClient.post().uri(properties.tokenBaseUrl() + "/token")
					.contentType(MediaType.APPLICATION_FORM_URLENCODED)
					.body(form)
					.retrieve()
					.body(JsonNode.class);
			String accessToken = token == null ? "" : token.path("access_token").asText("");
			if (accessToken.isEmpty()) {
				throw failed("토큰 응답에 access_token이 없어요", null);
			}
			JsonNode me = restClient.get().uri(properties.apiBaseUrl() + "/v1/userinfo")
					.header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
					.retrieve()
					.body(JsonNode.class);
			return new SocialSignIn(toProfile(me), accessToken);
		} catch (RestClientException e) {
			throw failed("구글 로그인 요청 실패", e);
		}
	}

	// 이번 로그인에서 받은 토큰을 폐기한다. 구글은 토큰을 폐기하면 그 앱에 준 권한도 함께 거둔다
	@Override
	public void discard(SocialSignIn signIn) {
		MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
		form.add("token", signIn.accessToken());
		try {
			restClient.post().uri(properties.tokenBaseUrl() + "/revoke")
					.contentType(MediaType.APPLICATION_FORM_URLENCODED)
					.body(form)
					.retrieve()
					.toBodilessEntity();
		} catch (RestClientException e) {
			throw failed("구글 토큰 폐기 실패", e);
		}
	}

	private static SocialProfile toProfile(JsonNode me) {
		String sub = me == null || !me.path("sub").isTextual() ? "" : me.path("sub").asText();
		if (sub.isBlank() || sub.length() > MAX_SUB_LENGTH) {
			throw failed("사용자 정보에 회원번호가 없거나 너무 길어요", null);
		}
		String email = me.path("email").isTextual() && !me.path("email").asText().isBlank()
				? me.path("email").asText() : null;
		// userinfo는 불리언으로 주지만, 문자열 "true"로 오는 경우도 받는다
		boolean verified = email != null && me.path("email_verified").asBoolean(false);
		JsonNode nameNode = me.path("name");
		String nickname = nameNode.isTextual() && !nameNode.asText().isBlank() ? nameNode.asText() : null;
		return new SocialProfile(SocialProvider.GOOGLE, sub, email, verified, nickname);
	}

	private static SocialLoginException failed(String reason, Exception cause) {
		// 응답 본문·토큰은 남기지 않고 예외 종류만 남긴다
		log.warn("{} ({})", reason, cause == null ? "-" : cause.getClass().getSimpleName());
		return new SocialLoginException(SocialError.FAILED);
	}
}
