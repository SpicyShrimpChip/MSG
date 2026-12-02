package com.msg.backend.domain.auth.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.msg.backend.domain.auth.dao.RefreshTokenRepository;
import com.msg.backend.domain.auth.dao.UserSocialAccountRepository;
import com.msg.backend.domain.auth.entity.SocialProvider;
import com.msg.backend.domain.auth.entity.UserSocialAccount;
import com.msg.backend.domain.user.dao.UserRepository;
import com.msg.backend.domain.user.entity.User;
import com.msg.backend.support.FakeGoogleServer;
import com.msg.backend.support.FakeKakaoServer;
import com.msg.backend.support.IntegrationTest;
import com.msg.backend.support.KakaoLoginFlow;
import com.msg.backend.support.KakaoLoginFlow.Started;
import com.msg.backend.support.MutableClock;
import com.msg.backend.support.TestApi;
import com.msg.backend.support.TestGoogle;
import com.msg.backend.support.TestKakao;
import jakarta.servlet.http.Cookie;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.web.util.UriComponentsBuilder;

// 구글 로그인: 카카오와 같은 판단(로그인·비밀번호 확인 뒤 연결·가입 마무리)을 쓰고, 가입을 거절하면 받은 토큰을 폐기한다
@IntegrationTest
class GoogleCallbackApiTest {

	private static final String FRONTEND = TestKakao.FRONTEND;
	private static final String GOOGLE_SUB = "109876543210987654321";

	@Autowired
	private MockMvc mockMvc;
	@Autowired
	private ObjectMapper objectMapper;
	@Autowired
	private FakeGoogleServer google;
	@Autowired
	private FakeKakaoServer kakao;
	@Autowired
	private UserRepository userRepository;
	@Autowired
	private UserSocialAccountRepository socialAccountRepository;
	@Autowired
	private RefreshTokenRepository refreshTokenRepository;
	@Autowired
	private MutableClock clock;

	@BeforeEach
	void setUp() {
		clock.reset();
		google.reset();
		kakao.reset();
		socialAccountRepository.deleteAllInBatch();
		refreshTokenRepository.deleteAllInBatch();
		userRepository.deleteAllInBatch();
	}

	@Test
	void start는_구글_인가_주소로_보내고_구글_경로에만_state_쿠키를_심는다() throws Exception {
		MockHttpServletResponse response = mockMvc.perform(get("/api/auth/google/start").param("returnTo", "/analysis"))
				.andExpect(status().isFound())
				.andReturn().getResponse();

		String location = response.getHeader(HttpHeaders.LOCATION);
		var uri = UriComponentsBuilder.fromUriString(location).build();
		assertThat(location).startsWith(google.baseUrl() + "/o/oauth2/v2/auth?");
		assertThat(uri.getQueryParams().getFirst("client_id")).isEqualTo(TestGoogle.CLIENT_ID);
		assertThat(uri.getQueryParams().getFirst("state")).matches("[A-Za-z0-9_-]{43}");
		assertThat(KakaoLoginFlow.stateSetCookie(response).orElseThrow())
				.contains("HttpOnly").contains("SameSite=Lax").contains("Path=/api/auth/google;");
		assertThat(google.totalCalls()).isZero();
	}

	@Test
	void 모르는_제공사의_시작_주소는_공개_주소가_아니다() throws Exception {
		// 공개 주소는 SecurityConfig에 제공사마다 적은 것뿐이다
		mockMvc.perform(get("/api/auth/naver/start")).andExpect(status().isUnauthorized());
		mockMvc.perform(get("/api/auth/naver/callback").param("code", "c").param("state", "s"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void 처음_온_사용자는_가입_마무리를_거쳐_구글_계정으로_가입한다() throws Exception {
		MockHttpServletResponse response = KakaoLoginFlow.login(mockMvc, "google", "/quizzes");

		assertThat(response.getHeader(HttpHeaders.LOCATION)).isEqualTo(FRONTEND + "/signup/social?returnTo=%2Fquizzes");
		assertThat(userRepository.count()).isZero();
		assertThat(google.calls(FakeGoogleServer.REVOKE)).isZero();
		Cookie ticket = KakaoLoginFlow.signupCookie(response);

		mockMvc.perform(get("/api/auth/social/pending").cookie(ticket))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.provider").value("google"))
				.andExpect(jsonPath("$.data.email").value("google@example.com"))
				.andExpect(jsonPath("$.data.nickname").value("구글이름"));

		signup(ticket).andExpect(status().isOk())
				.andExpect(jsonPath("$.data.user.email").value("google@example.com"));
		User user = userRepository.findByEmail("google@example.com").orElseThrow();
		assertThat(user.hasPassword()).isFalse();
		assertThat(socialAccountRepository.findByProviderAndProviderUserId(SocialProvider.GOOGLE, GOOGLE_SUB))
				.get().extracting(UserSocialAccount::getUserId).isEqualTo(user.getId());

		// 다음부터는 바로 로그인된다
		assertThat(KakaoLoginFlow.login(mockMvc, "google", null).getHeader(HttpHeaders.LOCATION))
				.isEqualTo(FRONTEND + "/auth/social/done?returnTo=%2F");
	}

	@Test
	void 같은_회원번호라도_제공사가_다르면_다른_계정이다() throws Exception {
		User user = userRepository.saveAndFlush(User.signUpWithSocial("kakao-user@example.com", "카카오", false, now()));
		socialAccountRepository.saveAndFlush(UserSocialAccount.link(user, SocialProvider.KAKAO, GOOGLE_SUB, now()));

		assertThat(KakaoLoginFlow.login(mockMvc, "google", null).getHeader(HttpHeaders.LOCATION))
				.isEqualTo(FRONTEND + "/signup/social?returnTo=%2F");
	}

	@Test
	void 확인되지_않은_이메일이면_막고_받은_토큰을_폐기한다() throws Exception {
		google.user(GOOGLE_SUB, "unverified@example.com", false, "이름");

		assertThat(KakaoLoginFlow.login(mockMvc, "google", null).getHeader(HttpHeaders.LOCATION))
				.isEqualTo(FRONTEND + "/login?socialError=email_unverified");
		assertThat(userRepository.count()).isZero();
		assertThat(google.calls(FakeGoogleServer.REVOKE)).isEqualTo(1);
		assertThat(google.lastForm(FakeGoogleServer.REVOKE)).containsEntry("token", FakeGoogleServer.ACCESS_TOKEN);
		assertThat(kakao.totalCalls()).isZero();
	}

	@Test
	void 토큰_폐기가_실패해도_거절_안내는_같다() throws Exception {
		google.user(GOOGLE_SUB, null, false, null);
		google.reply(FakeGoogleServer.REVOKE, 500, "{}");

		assertThat(KakaoLoginFlow.login(mockMvc, "google", "/analysis").getHeader(HttpHeaders.LOCATION))
				.isEqualTo(FRONTEND + "/login?socialError=email_required&returnTo=%2Fanalysis");
		assertThat(google.calls(FakeGoogleServer.REVOKE)).isEqualTo(1);
	}

	@Test
	void 같은_이메일의_비밀번호_회원은_비밀번호를_확인한_뒤_구글을_연결한다() throws Exception {
		TestApi.signupAndLogin(mockMvc, objectMapper, "same@example.com", Map.of());
		google.user(GOOGLE_SUB, "Same@Example.com", true, "이름");

		MockHttpServletResponse response = KakaoLoginFlow.login(mockMvc, "google", null);

		assertThat(response.getHeader(HttpHeaders.LOCATION)).isEqualTo(FRONTEND + "/auth/social/link?returnTo=%2F");
		assertThat(socialAccountRepository.count()).isZero();
		mockMvc.perform(post("/api/auth/social/link").cookie(KakaoLoginFlow.signupCookie(response))
						.header("X-Requested-With", "XMLHttpRequest")
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(Map.of("password", TestApi.PASSWORD))))
				.andExpect(status().isOk());
		assertThat(socialAccountRepository.findByProviderAndProviderUserId(SocialProvider.GOOGLE, GOOGLE_SUB))
				.isPresent();
	}

	@Test
	void 카카오가_연결된_비밀번호_회원에도_구글을_하나_더_연결할_수_있다() throws Exception {
		TestApi.signupAndLogin(mockMvc, objectMapper, "both@example.com", Map.of());
		User user = userRepository.findByEmail("both@example.com").orElseThrow();
		socialAccountRepository.saveAndFlush(UserSocialAccount.link(user, SocialProvider.KAKAO, "4242", now()));
		google.user(GOOGLE_SUB, "both@example.com", true, null);

		assertThat(KakaoLoginFlow.login(mockMvc, "google", null).getHeader(HttpHeaders.LOCATION))
				.isEqualTo(FRONTEND + "/auth/social/link?returnTo=%2F");
	}

	@Test
	void 같은_이메일이_비밀번호_없는_카카오_계정이면_link_conflict이고_토큰을_폐기한다() throws Exception {
		// 비밀번호가 없으면 계정 주인을 확인할 방법이 없어 연결하지 않는다
		User user = userRepository.saveAndFlush(User.signUpWithSocial("kakao-only@example.com", "카카오", false, now()));
		socialAccountRepository.saveAndFlush(UserSocialAccount.link(user, SocialProvider.KAKAO, "4242", now()));
		google.user(GOOGLE_SUB, "kakao-only@example.com", true, null);

		assertThat(KakaoLoginFlow.login(mockMvc, "google", null).getHeader(HttpHeaders.LOCATION))
				.isEqualTo(FRONTEND + "/login?socialError=link_conflict");
		assertThat(google.calls(FakeGoogleServer.REVOKE)).isEqualTo(1);
		assertThat(socialAccountRepository.count()).isEqualTo(1);
	}

	@Test
	void 취소하면_cancelled이고_구글을_부르지_않는다() throws Exception {
		Started started = KakaoLoginFlow.start(mockMvc, "google", null);

		MockHttpServletResponse response = mockMvc.perform(get("/api/auth/google/callback")
						.param("error", "access_denied").param("state", started.state()).cookie(started.stateCookie()))
				.andReturn().getResponse();

		assertThat(response.getHeader(HttpHeaders.LOCATION)).isEqualTo(FRONTEND + "/login?socialError=cancelled");
		assertThat(google.totalCalls()).isZero();
	}

	@Test
	void 구글_서버가_실패하면_failed() throws Exception {
		google.reply(FakeGoogleServer.TOKEN, 500, "{}");

		assertThat(KakaoLoginFlow.login(mockMvc, "google", null).getHeader(HttpHeaders.LOCATION))
				.isEqualTo(FRONTEND + "/login?socialError=failed");
		assertThat(userRepository.count()).isZero();
	}

	private ResultActions signup(Cookie ticket) throws Exception {
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("name", "구글 사용자");
		body.put("agreedTerms", true);
		body.put("agreedPrivacy", true);
		return mockMvc.perform(post("/api/auth/social/signup").cookie(ticket)
				.header("X-Requested-With", "XMLHttpRequest")
				.contentType(MediaType.APPLICATION_JSON)
				.content(objectMapper.writeValueAsString(body)));
	}

	private LocalDateTime now() {
		return LocalDateTime.now(clock);
	}
}
