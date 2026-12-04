package com.msg.backend.domain.auth.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.msg.backend.domain.auth.dao.EmailCodeRepository;
import com.msg.backend.domain.auth.dao.RefreshTokenRepository;
import com.msg.backend.domain.user.dao.UserRepository;
import com.msg.backend.support.IntegrationTest;
import com.msg.backend.support.MutableClock;
import com.msg.backend.support.RecordingEmailSender;
import com.msg.backend.support.SwitchableEmailVerificationPolicy;
import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

// 이메일 가입 인증 (app.email-verification.signup): 켜면 받은 코드가 있어야 가입되고, 끄면 지금처럼 코드 없이 가입한다
@IntegrationTest
class SignupEmailVerificationApiTest {

	private static final String EMAIL = "verify@example.com";
	private static final String PASSWORD = "Passw0rd!";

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
	void 꺼져_있으면_코드_없이_가입하고_이메일은_확인하지_않은_상태다() throws Exception {
		features()
				.andExpect(jsonPath("$.data.signupVerification").value(false))
				.andExpect(jsonPath("$.data.passwordReset").value(true));

		signup(EMAIL, PASSWORD, null).andExpect(status().isCreated());

		assertThat(userRepository.findByEmail(EMAIL).orElseThrow().isEmailVerified()).isFalse();
		requestCode(EMAIL)
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message").value("지금은 이메일 인증 없이 가입할 수 있어요. 화면을 새로고침해 주세요."));
	}

	@Test
	void 켜면_받은_코드로_가입하고_이메일_확인됨이_된다() throws Exception {
		verificationPolicy.enableSignup();
		features().andExpect(jsonPath("$.data.signupVerification").value(true));

		requestCode("Verify@Example.com")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.expiresInSeconds").value(600))
				.andExpect(jsonPath("$.data.resendAfterSeconds").value(60));
		String code = emailSender.lastCodeTo(EMAIL);
		assertThat(emailSender.sent().get(0).subject()).contains("회원가입");

		signup(EMAIL, PASSWORD, code).andExpect(status().isCreated());

		assertThat(userRepository.findByEmail(EMAIL).orElseThrow().isEmailVerified()).isTrue();
	}

	@Test
	void 켜져_있으면_코드가_없거나_틀리면_400이고_가입되지_않는다() throws Exception {
		verificationPolicy.enableSignup();
		requestCode(EMAIL).andExpect(status().isOk());
		String code = emailSender.lastCodeTo(EMAIL);
		String wrong = code.equals("000000") ? "111111" : "000000";

		signup(EMAIL, PASSWORD, null)
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message").value("이메일로 받은 인증 코드를 입력해 주세요."));
		signup(EMAIL, PASSWORD, wrong)
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message").value("인증 코드가 맞지 않아요. 메일의 6자리 코드를 다시 확인해 주세요."));

		assertThat(userRepository.findByEmail(EMAIL)).isEmpty();
	}

	@Test
	void 다른_이메일로_받은_코드로는_가입할_수_없다() throws Exception {
		verificationPolicy.enableSignup();
		requestCode("other@example.com").andExpect(status().isOk());

		signup(EMAIL, PASSWORD, emailSender.lastCodeTo("other@example.com"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message").value("인증 코드가 만료됐거나 이미 쓴 코드예요. 새 코드를 받아 주세요."));
	}

	@Test
	void 입력_오류는_코드를_쓰기_전에_막아_같은_코드로_다시_가입할_수_있다() throws Exception {
		verificationPolicy.enableSignup();
		requestCode(EMAIL).andExpect(status().isOk());
		String code = emailSender.lastCodeTo(EMAIL);

		signup(EMAIL, "short", code)
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message").value("비밀번호는 8자 이상이어야 해요."));

		signup(EMAIL, PASSWORD, code).andExpect(status().isCreated());
	}

	@Test
	void 이미_가입한_이메일로는_코드를_보내지_않고_409() throws Exception {
		signup(EMAIL, PASSWORD, null).andExpect(status().isCreated());
		verificationPolicy.enableSignup();

		requestCode(EMAIL)
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.message").value("이미 가입된 이메일이에요."));
		assertThat(emailSender.sent()).isEmpty();
	}

	@Test
	void 스위치를_켜도_메일_기능이_꺼져_있으면_코드_없이_가입한다() throws Exception {
		verificationPolicy.enableSignup();
		emailSender.disable();

		features()
				.andExpect(jsonPath("$.data.signupVerification").value(false))
				.andExpect(jsonPath("$.data.passwordReset").value(false));
		signup(EMAIL, PASSWORD, null).andExpect(status().isCreated());
	}

	private ResultActions features() throws Exception {
		return mockMvc.perform(get("/api/auth/email-features")).andExpect(status().isOk());
	}

	private ResultActions requestCode(String email) throws Exception {
		return mockMvc.perform(post("/api/auth/signup/code")
				.contentType(MediaType.APPLICATION_JSON)
				.content(objectMapper.writeValueAsString(Map.of("email", email))));
	}

	private ResultActions signup(String email, String password, String code) throws Exception {
		Map<String, Object> body = new HashMap<>();
		body.put("email", email);
		body.put("name", "인증");
		body.put("password", password);
		body.put("passwordConfirm", password);
		body.put("agreedTerms", true);
		body.put("agreedPrivacy", true);
		body.put("agreedAiAnalysis", false);
		if (code != null) {
			body.put("emailCode", code);
		}
		return mockMvc.perform(post("/api/auth/signup")
				.contentType(MediaType.APPLICATION_JSON)
				.content(objectMapper.writeValueAsString(body)));
	}
}
