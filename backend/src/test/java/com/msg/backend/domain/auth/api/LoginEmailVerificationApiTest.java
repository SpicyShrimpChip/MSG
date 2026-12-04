package com.msg.backend.domain.auth.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.msg.backend.domain.auth.dao.EmailCodeRepository;
import com.msg.backend.domain.auth.dao.RefreshTokenRepository;
import com.msg.backend.domain.user.dao.UserRepository;
import com.msg.backend.domain.user.entity.User;
import com.msg.backend.support.IntegrationTest;
import com.msg.backend.support.MutableClock;
import com.msg.backend.support.RecordingEmailSender;
import com.msg.backend.support.SwitchableEmailVerificationPolicy;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

// 로그인 때 한 번 이메일 확인 (app.email-verification.login): 확인하지 않은 비밀번호 계정은 코드를 받아야 로그인되고, 한 번 확인하면 다시 묻지 않는다
@IntegrationTest
class LoginEmailVerificationApiTest {

	private static final String EMAIL = "old@example.com";
	private static final String PASSWORD = "Passw0rd!";
	private static final String IP = "10.9.0.1";

	@Autowired
	private MockMvc mockMvc;
	@Autowired
	private ObjectMapper objectMapper;
	@Autowired
	private UserRepository userRepository;
	@Autowired
	private RefreshTokenRepository refreshTokenRepository;
	@Autowired
	private EmailCodeRepository emailCodeRepository;
	@Autowired
	private PasswordEncoder passwordEncoder;
	@Autowired
	private RecordingEmailSender emailSender;
	@Autowired
	private SwitchableEmailVerificationPolicy verificationPolicy;
	@Autowired
	private MutableClock clock;

	@BeforeEach
	void setUp() {
		clock.reset();
		emailSender.reset();
		verificationPolicy.reset();
		emailCodeRepository.deleteAllInBatch();
		refreshTokenRepository.deleteAllInBatch();
		userRepository.deleteAllInBatch();
	}

	@AfterEach
	void tearDown() {
		emailSender.reset();
		verificationPolicy.reset();
	}

	@Test
	void 꺼져_있으면_확인하지_않은_계정도_바로_로그인된다() throws Exception {
		createUser(false);

		login(null)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.accessToken").isString())
				.andExpect(jsonPath("$.data.emailVerificationRequired").value(false))
				.andExpect(jsonPath("$.data.emailCode").doesNotExist());
		assertThat(emailSender.sent()).isEmpty();
	}

	@Test
	void 켜면_코드를_보내고_로그인하지_않으며_코드로_다시_로그인하면_확인되고_다음부터_묻지_않는다() throws Exception {
		createUser(false);
		verificationPolicy.enableLogin();

		login(null)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.emailVerificationRequired").value(true))
				.andExpect(jsonPath("$.data.accessToken").doesNotExist())
				.andExpect(jsonPath("$.data.emailCode.expiresInSeconds").value(600))
				.andExpect(jsonPath("$.data.emailCode.resendAfterSeconds").value(60))
				.andExpect(header().doesNotExist(HttpHeaders.SET_COOKIE));
		assertThat(refreshTokenRepository.count()).isZero();
		String code = emailSender.lastCodeTo(EMAIL);
		assertThat(emailSender.sent().get(0).subject()).contains("이메일 확인");

		login(code)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.accessToken").isString())
				.andExpect(jsonPath("$.data.user.email").value(EMAIL))
				.andExpect(jsonPath("$.data.emailVerificationRequired").value(false))
				.andExpect(header().exists(HttpHeaders.SET_COOKIE));
		assertThat(userRepository.findByEmail(EMAIL).orElseThrow().isEmailVerified()).isTrue();

		login(null).andExpect(jsonPath("$.data.accessToken").isString());
		assertThat(emailSender.sent()).hasSize(1);
	}

	@Test
	void 이미_확인한_계정은_켜져_있어도_바로_로그인된다() throws Exception {
		createUser(true);
		verificationPolicy.enableLogin();

		login(null).andExpect(jsonPath("$.data.accessToken").isString());
		assertThat(emailSender.sent()).isEmpty();
	}

	@Test
	void 코드가_틀리면_400이고_로그인되지_않는다() throws Exception {
		createUser(false);
		verificationPolicy.enableLogin();
		login(null);
		String code = emailSender.lastCodeTo(EMAIL);

		login(code.equals("000000") ? "111111" : "000000")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message").value("인증 코드가 맞지 않아요. 메일의 6자리 코드를 다시 확인해 주세요."));
		assertThat(refreshTokenRepository.count()).isZero();
		assertThat(userRepository.findByEmail(EMAIL).orElseThrow().isEmailVerified()).isFalse();
	}

	@Test
	void 비밀번호가_틀리면_코드를_보내지_않는다() throws Exception {
		createUser(false);
		verificationPolicy.enableLogin();

		loginWith("Wrong1!pass", null).andExpect(status().isUnauthorized());
		assertThat(emailSender.sent()).isEmpty();
	}

	@Test
	void 코드를_보낸_직후_다시_로그인하면_새로_보내지_않고_이미_보낸_코드를_쓴다() throws Exception {
		createUser(false);
		verificationPolicy.enableLogin();
		login(null);
		String code = emailSender.lastCodeTo(EMAIL);

		// 이미 보낸 코드의 남은 시간을 준다
		clock.advance(Duration.ofSeconds(20));
		login(null)
				.andExpect(jsonPath("$.data.emailVerificationRequired").value(true))
				.andExpect(jsonPath("$.data.emailCode.expiresInSeconds").value(580))
				.andExpect(jsonPath("$.data.emailCode.resendAfterSeconds").value(40));
		assertThat(emailSender.sent()).hasSize(1);
		login(code).andExpect(jsonPath("$.data.accessToken").isString());
	}

	@Test
	void 다시_받기는_간격_안이면_429이고_지나면_새_코드를_보낸다() throws Exception {
		createUser(false);
		verificationPolicy.enableLogin();
		login(null);

		resend()
				.andExpect(status().isTooManyRequests())
				.andExpect(jsonPath("$.message").value("인증 코드는 60초 뒤에 다시 받을 수 있어요."));

		clock.advance(Duration.ofSeconds(61));
		resend()
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.expiresInSeconds").value(600))
				.andExpect(jsonPath("$.data.resendAfterSeconds").value(60));
		assertThat(emailSender.sent()).hasSize(2);
		login(emailSender.lastCodeTo(EMAIL)).andExpect(jsonPath("$.data.accessToken").isString());
	}

	@Test
	void 메일을_보내지_못하면_확인_없이_로그인시키고_다음에_다시_묻는다() throws Exception {
		createUser(false);
		verificationPolicy.enableLogin();
		emailSender.failSending();

		login(null).andExpect(jsonPath("$.data.accessToken").isString());
		assertThat(userRepository.findByEmail(EMAIL).orElseThrow().isEmailVerified()).isFalse();

		emailSender.reset();
		login(null).andExpect(jsonPath("$.data.emailVerificationRequired").value(true));
	}

	private void createUser(boolean verified) {
		User user = User.signUp(EMAIL, passwordEncoder.encode(PASSWORD), "기존", false, LocalDateTime.now(clock));
		if (verified) {
			user.markEmailVerified(LocalDateTime.now(clock));
		}
		userRepository.saveAndFlush(user);
	}

	private ResultActions login(String code) throws Exception {
		return loginWith(PASSWORD, code);
	}

	private ResultActions loginWith(String password, String code) throws Exception {
		return mockMvc.perform(post("/api/auth/login")
				.with(request -> {
					request.setRemoteAddr(IP);
					return request;
				})
				.header("X-Requested-With", "XMLHttpRequest")
				.contentType(MediaType.APPLICATION_JSON)
				.content(objectMapper.writeValueAsString(body(password, code))));
	}

	private ResultActions resend() throws Exception {
		return mockMvc.perform(post("/api/auth/login/code")
				.with(request -> {
					request.setRemoteAddr(IP);
					return request;
				})
				.header("X-Requested-With", "XMLHttpRequest")
				.contentType(MediaType.APPLICATION_JSON)
				.content(objectMapper.writeValueAsString(body(PASSWORD, null))));
	}

	private static Map<String, Object> body(String password, String code) {
		Map<String, Object> body = new HashMap<>();
		body.put("email", EMAIL);
		body.put("password", password);
		if (code != null) {
			body.put("emailCode", code);
		}
		return body;
	}
}
