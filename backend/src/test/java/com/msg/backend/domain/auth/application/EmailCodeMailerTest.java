package com.msg.backend.domain.auth.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.msg.backend.domain.auth.dao.EmailCodeRepository;
import com.msg.backend.domain.auth.entity.EmailCodePurpose;
import com.msg.backend.global.error.BusinessException;
import com.msg.backend.global.mail.EmailMessage;
import com.msg.backend.support.IntegrationTest;
import com.msg.backend.support.MutableClock;
import com.msg.backend.support.RecordingEmailSender;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

// 인증 코드 메일: 받은 코드로 확인되고, 꺼져 있거나 보내지 못하면 503이며 못 보낸 코드는 남지 않는다
@IntegrationTest
class EmailCodeMailerTest {

	private static final String EMAIL = "mail@example.com";

	@Autowired
	private EmailCodeMailer mailer;
	@Autowired
	private EmailCodeService codeService;
	@Autowired
	private EmailCodeRepository repository;
	@Autowired
	private RecordingEmailSender emailSender;
	@Autowired
	private MutableClock clock;

	@BeforeEach
	void setUp() {
		clock.reset();
		emailSender.reset();
		repository.deleteAllInBatch();
	}

	@AfterEach
	void tearDown() {
		emailSender.reset();
	}

	@Test
	void 받은_메일의_코드로_확인된다() {
		mailer.sendCode("Mail@Example.com", EmailCodePurpose.PASSWORD_RESET);

		assertThat(emailSender.sent()).hasSize(1);
		EmailMessage message = emailSender.sent().get(0);
		String code = emailSender.lastCodeTo(EMAIL);
		assertThat(message.subject()).isEqualTo("[MSG] 비밀번호 재설정 인증 코드 " + code);
		assertThat(message.text()).contains("비밀번호 재설정 인증 코드예요", "10분 동안 한 번만", "직접 요청하지 않았다면");
		assertThat(message.html()).contains("비밀번호 재설정 인증 코드예요", code, "10분 동안 한 번만", "/email/msg-logo.png", "alt=\"MSG\"")
				.doesNotContain("{{");
		assertThat(codeService.verify(EMAIL, EmailCodePurpose.PASSWORD_RESET, code)).isEqualTo(EmailCodeCheck.VALID);
	}

	@Test
	void HTML에_넣는_값은_이스케이프한다() {
		assertThat(mailer.html("<b>가입</b>", "12&34", 10)).contains("&lt;b&gt;가입&lt;/b&gt;", "12&amp;34")
				.doesNotContain("<b>가입</b>");
	}

	@Test
	void 메일이_꺼져_있으면_코드를_만들지_않고_503() {
		emailSender.disable();

		assertThat(mailer.available()).isFalse();
		assertThatThrownBy(() -> mailer.sendCode(EMAIL, EmailCodePurpose.SIGNUP)).isInstanceOf(BusinessException.class)
				.extracting(e -> ((BusinessException) e).getStatus()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
		assertThat(repository.count()).isZero();
	}

	@Test
	void 보내지_못하면_코드를_지우고_503이며_바로_다시_받을_수_있다() {
		emailSender.failSending();

		assertThatThrownBy(() -> mailer.sendCode(EMAIL, EmailCodePurpose.SIGNUP)).isInstanceOf(BusinessException.class)
				.hasMessage(EmailCodeMailer.UNAVAILABLE_MESSAGE);
		assertThat(repository.count()).isZero();

		emailSender.reset();
		mailer.sendCode(EMAIL, EmailCodePurpose.SIGNUP);
		assertThat(emailSender.sent()).hasSize(1);
	}
}
