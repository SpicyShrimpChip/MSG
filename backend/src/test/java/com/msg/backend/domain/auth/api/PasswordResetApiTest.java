package com.msg.backend.domain.auth.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.msg.backend.domain.auth.dao.EmailCodeRepository;
import com.msg.backend.domain.auth.dao.RefreshTokenRepository;
import com.msg.backend.domain.auth.entity.EmailCodePurpose;
import com.msg.backend.domain.user.dao.UserRepository;
import com.msg.backend.domain.user.entity.User;
import com.msg.backend.support.IntegrationTest;
import com.msg.backend.support.MutableClock;
import com.msg.backend.support.RecordingEmailSender;
import jakarta.servlet.http.Cookie;
import java.time.LocalDateTime;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;

// 비밀번호 재설정: 비밀번호 계정에만 코드를 보내고(응답은 같다), 맞는 코드로 바꾸면 모든 세션이 끝난다
@IntegrationTest
class PasswordResetApiTest {

	private static final String EMAIL = "reset@example.com";
	private static final String OLD_PASSWORD = "OldPassw0rd!";
	private static final String NEW_PASSWORD = "NewPassw0rd!";
	private static final String SENT_MESSAGE = "입력한 이메일로 가입한 계정이 있으면 인증 코드를 보냈어요. 메일함을 확인해 주세요.";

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
	private MutableClock clock;

	@BeforeEach
	void setUp() {
		clock.reset();
		emailSender.reset();
		emailCodeRepository.deleteAllInBatch();
		refreshTokenRepository.deleteAllInBatch();
		userRepository.deleteAllInBatch();
	}

	@AfterEach
	void tearDown() {
		emailSender.reset();
	}

	@Test
	void 받은_코드로_비밀번호를_바꾸면_새_비밀번호로만_로그인되고_기존_세션은_끝난다() throws Exception {
		createPasswordUser(EMAIL);
		String oldSession = refreshCookie(login(EMAIL, OLD_PASSWORD, "10.1.0.1").andExpect(status().isOk()).andReturn());

		requestCode("Reset@Example.com")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.message").value(SENT_MESSAGE));
		String code = emailSender.lastCodeTo(EMAIL);
		assertThat(emailSender.sent().get(0).subject()).contains("비밀번호 재설정");

		reset(EMAIL, code, NEW_PASSWORD)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.message").value("비밀번호를 바꿨어요. 새 비밀번호로 로그인해 주세요."));

		login(EMAIL, OLD_PASSWORD, "10.1.0.2").andExpect(status().isUnauthorized());
		login(EMAIL, NEW_PASSWORD, "10.1.0.2").andExpect(status().isOk());
		assertThat(userRepository.findByEmail(EMAIL).orElseThrow().isEmailVerified()).isTrue();
		refresh(oldSession).andExpect(status().isUnauthorized());
	}

	@Test
	void 없는_이메일과_소셜로만_가입한_계정에는_보내지_않고_같은_응답을_준다() throws Exception {
		userRepository.saveAndFlush(User.signUpWithSocial("social@example.com", "카카오", false, LocalDateTime.now(clock)));

		// 남은 시간도 보낸 경우와 같은 값이라 응답으로 가입 여부를 알 수 없다
		requestCode("nobody@example.com")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.message").value(SENT_MESSAGE))
				.andExpect(jsonPath("$.data.expiresInSeconds").value(600))
				.andExpect(jsonPath("$.data.resendAfterSeconds").value(60));
		requestCode("social@example.com")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.message").value(SENT_MESSAGE));

		assertThat(emailSender.sent()).isEmpty();
		// 회원이 아닌 사람의 이메일은 저장하지 않는다
		assertThat(emailCodeRepository.count()).isZero();
	}

	@Test
	void 코드가_틀리면_400이고_비밀번호는_그대로이며_틀린_횟수가_남는다() throws Exception {
		createPasswordUser(EMAIL);
		requestCode(EMAIL).andExpect(status().isOk());
		String code = emailSender.lastCodeTo(EMAIL);
		String wrong = code.equals("000000") ? "111111" : "000000";

		reset(EMAIL, wrong, NEW_PASSWORD)
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message").value("인증 코드가 맞지 않아요. 메일의 6자리 코드를 다시 확인해 주세요."));

		assertThat(emailCodeRepository.findFirstByEmailAndPurposeOrderByCreatedAtDescIdDesc(EMAIL,
				EmailCodePurpose.PASSWORD_RESET).orElseThrow().getAttempts()).isEqualTo(1);
		login(EMAIL, OLD_PASSWORD, "10.2.0.1").andExpect(status().isOk());
	}

	@Test
	void 새_비밀번호가_규칙에_맞지_않으면_코드를_쓰지_않고_400() throws Exception {
		createPasswordUser(EMAIL);
		requestCode(EMAIL).andExpect(status().isOk());
		String code = emailSender.lastCodeTo(EMAIL);

		reset(EMAIL, code, "short")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message").value("비밀번호는 8자 이상이어야 해요."));
		resetWithConfirm(EMAIL, code, NEW_PASSWORD, "Different1!")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message").value("새 비밀번호가 서로 달라요. 다시 확인해 주세요."));

		reset(EMAIL, code, NEW_PASSWORD).andExpect(status().isOk());
	}

	@Test
	void 한_번_쓴_코드는_다시_쓸_수_없다() throws Exception {
		createPasswordUser(EMAIL);
		requestCode(EMAIL).andExpect(status().isOk());
		String code = emailSender.lastCodeTo(EMAIL);
		reset(EMAIL, code, NEW_PASSWORD).andExpect(status().isOk());

		reset(EMAIL, code, "Another1!pw")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message").value("인증 코드가 만료됐거나 이미 쓴 코드예요. 새 코드를 받아 주세요."));
	}

	@Test
	void 비밀번호를_바꾸면_여러_번_틀려_잠긴_이메일도_바로_로그인된다() throws Exception {
		createPasswordUser(EMAIL);
		for (int i = 0; i < 5; i++) {
			login(EMAIL, "Wrong1!pass", "10.3.0.1");
		}
		login(EMAIL, OLD_PASSWORD, "10.3.0.1").andExpect(status().isTooManyRequests());

		requestCode(EMAIL).andExpect(status().isOk());
		resetFrom("10.3.0.1", EMAIL, emailSender.lastCodeTo(EMAIL), NEW_PASSWORD).andExpect(status().isOk());

		login(EMAIL, NEW_PASSWORD, "10.3.0.1").andExpect(status().isOk());
	}

	@Test
	void 메일이_꺼져_있으면_가입_여부와_상관없이_503() throws Exception {
		createPasswordUser(EMAIL);
		emailSender.disable();

		requestCode(EMAIL).andExpect(status().isServiceUnavailable());
		requestCode("nobody@example.com")
				.andExpect(status().isServiceUnavailable())
				.andExpect(jsonPath("$.message").value("지금은 인증 메일을 보낼 수 없어요. 잠시 뒤 다시 시도해 주세요."));
	}

	@Test
	void 같은_이메일로_바로_다시_받으면_429() throws Exception {
		createPasswordUser(EMAIL);
		requestCode(EMAIL).andExpect(status().isOk());

		requestCode(EMAIL)
				.andExpect(status().isTooManyRequests())
				.andExpect(jsonPath("$.message").value("인증 코드는 60초 뒤에 다시 받을 수 있어요."));
	}

	private void createPasswordUser(String email) {
		userRepository.saveAndFlush(User.signUp(email, passwordEncoder.encode(OLD_PASSWORD), "재설정", false,
				LocalDateTime.now(clock)));
	}

	private ResultActions requestCode(String email) throws Exception {
		return mockMvc.perform(post("/api/auth/password-reset/code")
				.contentType(MediaType.APPLICATION_JSON)
				.content(objectMapper.writeValueAsString(Map.of("email", email))));
	}

	private ResultActions reset(String email, String code, String password) throws Exception {
		return resetWithConfirm(email, code, password, password);
	}

	private ResultActions resetWithConfirm(String email, String code, String password, String confirm) throws Exception {
		return resetFrom("127.0.0.1", email, code, password, confirm);
	}

	private ResultActions resetFrom(String remoteAddr, String email, String code, String password) throws Exception {
		return resetFrom(remoteAddr, email, code, password, password);
	}

	private ResultActions resetFrom(String remoteAddr, String email, String code, String password, String confirm)
			throws Exception {
		return mockMvc.perform(post("/api/auth/password-reset")
				.with(request -> {
					request.setRemoteAddr(remoteAddr);
					return request;
				})
				.contentType(MediaType.APPLICATION_JSON)
				.content(objectMapper.writeValueAsString(Map.of("email", email, "code", code, "newPassword", password,
						"newPasswordConfirm", confirm))));
	}

	private ResultActions login(String email, String password, String remoteAddr) throws Exception {
		return mockMvc.perform(post("/api/auth/login")
				.with(request -> {
					request.setRemoteAddr(remoteAddr);
					return request;
				})
				.header("X-Requested-With", "XMLHttpRequest")
				.contentType(MediaType.APPLICATION_JSON)
				.content(objectMapper.writeValueAsString(Map.of("email", email, "password", password))));
	}

	private ResultActions refresh(String refreshToken) throws Exception {
		return mockMvc.perform(post("/api/auth/refresh")
				.header("X-Requested-With", "XMLHttpRequest")
				.cookie(new Cookie("refresh_token", refreshToken)));
	}

	private static String refreshCookie(MvcResult result) {
		String header = result.getResponse().getHeader(HttpHeaders.SET_COOKIE);
		return header.substring("refresh_token=".length(), header.indexOf(';'));
	}
}
