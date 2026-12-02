package com.msg.backend.domain.auth.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.msg.backend.domain.auth.entity.SocialProvider;
import com.msg.backend.support.FakeGoogleServer;
import java.time.Duration;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.util.UriComponentsBuilder;

// 구글 인가 주소·토큰·사용자 정보·토큰 폐기 요청. 실제 구글 대신 로컬 가짜 서버로 확인한다
class GoogleClientTest {

	private static final String REDIRECT_URI = "http://localhost:5173/api/auth/google/callback";

	private FakeGoogleServer google;

	@BeforeEach
	void start() {
		google = FakeGoogleServer.start();
	}

	@AfterEach
	void stop() {
		google.close();
	}

	@Test
	void 인가_주소에_범위_openid_email_profile과_계정_고르기를_넣는다() {
		String url = client(Duration.ofSeconds(2)).authorizeUrl("state-123");

		var uri = UriComponentsBuilder.fromUriString(url).build();
		assertThat(uri.getPath()).isEqualTo("/o/oauth2/v2/auth");
		var query = UriComponentsBuilder.fromUriString(url).build(true).getQueryParams();
		assertThat(query.getFirst("response_type")).isEqualTo("code");
		assertThat(query.getFirst("client_id")).isEqualTo("cid");
		assertThat(query.getFirst("scope")).isEqualTo("openid%20email%20profile");
		assertThat(query.getFirst("state")).isEqualTo("state-123");
		assertThat(query.getFirst("prompt")).isEqualTo("select_account");
		assertThat(query.getFirst("redirect_uri")).isEqualTo(REDIRECT_URI);
	}

	@Test
	void 코드로_프로필을_받는다() {
		SocialSignIn signIn = client(Duration.ofSeconds(2)).signIn("auth-code");

		assertThat(google.lastForm(FakeGoogleServer.TOKEN))
				.containsEntry("grant_type", "authorization_code")
				.containsEntry("client_id", "cid")
				.containsEntry("client_secret", "csecret")
				.containsEntry("redirect_uri", REDIRECT_URI)
				.containsEntry("code", "auth-code");
		assertThat(google.lastAuthorization(FakeGoogleServer.USERINFO))
				.isEqualTo("Bearer " + FakeGoogleServer.ACCESS_TOKEN);
		SocialProfile profile = signIn.profile();
		assertThat(profile.provider()).isEqualTo(SocialProvider.GOOGLE);
		assertThat(profile.providerUserId()).isEqualTo("109876543210987654321");
		assertThat(profile.email()).isEqualTo("google@example.com");
		assertThat(profile.emailVerified()).isTrue();
		assertThat(profile.nickname()).isEqualTo("구글이름");
		assertThat(signIn.accessToken()).isEqualTo(FakeGoogleServer.ACCESS_TOKEN);
		// 토큰이 로그에 찍히지 않게
		assertThat(signIn.toString()).doesNotContain(FakeGoogleServer.ACCESS_TOKEN);
	}

	@Test
	void 확인되지_않은_이메일은_확인_안_됨으로_받는다() {
		google.user("1", "unverified@example.com", false, "이름");
		assertThat(client(Duration.ofSeconds(2)).signIn("c").profile().emailVerified()).isFalse();
	}

	@Test
	void email_verified가_문자열이어도_읽는다() {
		google.reply(FakeGoogleServer.USERINFO, 200,
				"{\"sub\":\"1\",\"email\":\"s@example.com\",\"email_verified\":\"true\"}");
		SocialProfile profile = client(Duration.ofSeconds(2)).signIn("c").profile();
		assertThat(profile.emailVerified()).isTrue();
		assertThat(profile.nickname()).isNull();
	}

	@Test
	void 이메일이_없으면_null이다() {
		google.user("1", null, false, null);
		SocialProfile profile = client(Duration.ofSeconds(2)).signIn("c").profile();
		assertThat(profile.email()).isNull();
		assertThat(profile.emailVerified()).isFalse();
	}

	@Test
	void 회원번호가_없거나_너무_길면_실패한다() {
		google.reply(FakeGoogleServer.USERINFO, 200, "{\"email\":\"a@example.com\",\"email_verified\":true}");
		assertThatThrownBy(() -> client(Duration.ofSeconds(2)).signIn("c")).isInstanceOf(SocialLoginException.class);

		google.user("1".repeat(65), "a@example.com", true, null);
		assertThatThrownBy(() -> client(Duration.ofSeconds(2)).signIn("c")).isInstanceOf(SocialLoginException.class);
	}

	@Test
	void 토큰_발급이_실패하면_사용자_정보를_부르지_않는다() {
		google.reply(FakeGoogleServer.TOKEN, 400, "{\"error\":\"invalid_grant\"}");
		assertThatThrownBy(() -> client(Duration.ofSeconds(2)).signIn("c")).isInstanceOf(SocialLoginException.class);
		assertThat(google.calls(FakeGoogleServer.USERINFO)).isZero();
	}

	@Test
	void 응답이_늦으면_시간_초과로_실패한다() {
		google.delay(FakeGoogleServer.USERINFO, Duration.ofSeconds(3));
		assertThatThrownBy(() -> client(Duration.ofSeconds(1)).signIn("c")).isInstanceOf(SocialLoginException.class);
	}

	@Test
	void discard는_받은_토큰을_폐기한다() {
		GoogleClient client = client(Duration.ofSeconds(2));
		client.discard(client.signIn("c"));

		assertThat(google.calls(FakeGoogleServer.REVOKE)).isEqualTo(1);
		assertThat(google.lastForm(FakeGoogleServer.REVOKE)).containsEntry("token", FakeGoogleServer.ACCESS_TOKEN);
	}

	@Test
	void 폐기가_실패하면_예외를_던진다() {
		google.reply(FakeGoogleServer.REVOKE, 400, "{\"error\":\"invalid_token\"}");
		GoogleClient client = client(Duration.ofSeconds(2));
		SocialSignIn signIn = client.signIn("c");
		assertThatThrownBy(() -> client.discard(signIn)).isInstanceOf(SocialLoginException.class);
	}

	@Test
	void 키나_리디렉션_주소가_비면_꺼진다() {
		assertThat(client(Duration.ofSeconds(2)).enabled()).isTrue();
		assertThat(new GoogleClient(new GoogleProperties("cid", "", REDIRECT_URI, google.baseUrl(), google.baseUrl(),
				google.baseUrl(), null)).enabled()).isFalse();
	}

	private GoogleClient client(Duration timeout) {
		return new GoogleClient(new GoogleProperties("cid", "csecret", REDIRECT_URI, google.baseUrl(), google.baseUrl(),
				google.baseUrl(), timeout));
	}
}
