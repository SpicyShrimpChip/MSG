package com.msg.backend.domain.auth.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.msg.backend.domain.auth.application.EmailCodeService.IssuedEmailCode;
import com.msg.backend.domain.auth.dao.EmailCodeRepository;
import com.msg.backend.domain.auth.entity.EmailCode;
import com.msg.backend.domain.auth.entity.EmailCodePurpose;
import com.msg.backend.global.error.BusinessException;
import com.msg.backend.support.IntegrationTest;
import com.msg.backend.support.MutableClock;
import java.time.Duration;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;

// 이메일 인증 코드: 해시 저장, 한 번만 쓰기, 틀린 횟수·만료, 다시 보내기 간격·24시간 발송 수, 오래된 코드 정리
@IntegrationTest
class EmailCodeServiceTest {

	private static final String EMAIL = "code@example.com";
	private static final EmailCodePurpose SIGNUP = EmailCodePurpose.SIGNUP;

	@Autowired
	private EmailCodeService service;
	@Autowired
	private EmailCodeRepository repository;
	@Autowired
	private MutableClock clock;

	@BeforeEach
	void setUp() {
		clock.reset();
		repository.deleteAllInBatch();
	}

	@AfterEach
	void tearDown() {
		clock.reset();
	}

	@Test
	void 코드는_6자리_숫자이고_원문을_저장하지_않는다() {
		IssuedEmailCode issued = service.issue(" Code@Example.com ", SIGNUP);

		assertThat(issued.code()).matches("\\d{6}");
		assertThat(issued.email()).isEqualTo(EMAIL);
		assertThat(issued.toString()).doesNotContain(issued.code());
		EmailCode saved = repository.findById(issued.id()).orElseThrow();
		assertThat(saved.getEmail()).isEqualTo(EMAIL);
		assertThat(saved.getCodeHash()).doesNotContain(issued.code()).startsWith("$2");
	}

	@Test
	void 맞는_코드는_한_번만_쓸_수_있다() {
		String code = service.issue(EMAIL, SIGNUP).code();

		assertThat(service.verify("CODE@example.com", SIGNUP, " " + code + " ")).isEqualTo(EmailCodeCheck.VALID);
		assertThat(service.verify(EMAIL, SIGNUP, code)).isEqualTo(EmailCodeCheck.EXPIRED);
	}

	@Test
	void 용도가_다르면_같은_코드로_확인되지_않는다() {
		String code = service.issue(EMAIL, SIGNUP).code();

		assertThat(service.verify(EMAIL, EmailCodePurpose.PASSWORD_RESET, code)).isEqualTo(EmailCodeCheck.EXPIRED);
		assertThat(service.verify(EMAIL, SIGNUP, code)).isEqualTo(EmailCodeCheck.VALID);
	}

	@Test
	void 유효_시간이_지나면_받지_않는다() {
		String code = service.issue(EMAIL, SIGNUP).code();
		clock.advance(Duration.ofMinutes(10));

		assertThat(service.verify(EMAIL, SIGNUP, code)).isEqualTo(EmailCodeCheck.EXPIRED);
	}

	@Test
	void 다섯_번_틀리면_맞는_코드도_받지_않는다() {
		String code = service.issue(EMAIL, SIGNUP).code();
		String wrong = code.equals("000000") ? "111111" : "000000";

		for (int i = 0; i < 4; i++) {
			assertThat(service.verify(EMAIL, SIGNUP, wrong)).isEqualTo(EmailCodeCheck.INVALID);
		}
		assertThat(service.verify(EMAIL, SIGNUP, "12ab")).isEqualTo(EmailCodeCheck.TOO_MANY_ATTEMPTS);
		assertThat(service.verify(EMAIL, SIGNUP, code)).isEqualTo(EmailCodeCheck.TOO_MANY_ATTEMPTS);
	}

	@Test
	void 확인_결과로_예외를_던져도_틀린_횟수는_남는다() {
		IssuedEmailCode issued = service.issue(EMAIL, SIGNUP);
		String wrong = issued.code().equals("000000") ? "111111" : "000000";

		assertThatThrownBy(() -> service.verify(EMAIL, SIGNUP, wrong).orThrow()).isInstanceOf(BusinessException.class)
				.hasMessageContaining("인증 코드가 맞지 않아요");

		assertThat(repository.findById(issued.id()).orElseThrow().getAttempts()).isEqualTo(1);
	}

	@Test
	void 새_코드를_받으면_이전_코드는_쓸_수_없다() {
		String first = service.issue(EMAIL, SIGNUP).code();
		clock.advance(Duration.ofSeconds(60));
		String second = service.issue(EMAIL, SIGNUP).code();

		if (!first.equals(second)) {
			assertThat(service.verify(EMAIL, SIGNUP, first)).isEqualTo(EmailCodeCheck.INVALID);
		}
		assertThat(service.verify(EMAIL, SIGNUP, second)).isEqualTo(EmailCodeCheck.VALID);
	}

	@Test
	void 다시_보내기_간격_안이면_429() {
		service.issue(EMAIL, SIGNUP);
		clock.advance(Duration.ofSeconds(30));

		assertThatThrownBy(() -> service.issue(EMAIL, SIGNUP)).isInstanceOf(BusinessException.class)
				.hasMessageContaining("30초 뒤")
				.extracting(e -> ((BusinessException) e).getStatus()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS);
		// 다른 용도·다른 이메일은 따로 센다
		service.issue(EMAIL, EmailCodePurpose.PASSWORD_RESET);
		service.issue("other@example.com", SIGNUP);
	}

	@Test
	void 하루_발송_수를_다_쓰면_24시간_동안_429() {
		for (int i = 0; i < 5; i++) {
			service.issue(EMAIL, SIGNUP);
			clock.advance(Duration.ofMinutes(1));
		}
		assertThatThrownBy(() -> service.issue(EMAIL, SIGNUP)).isInstanceOf(BusinessException.class)
				.hasMessageContaining("24시간 동안 받을 수 있는 인증 코드(5번)");

		clock.advance(Duration.ofHours(24));
		service.issue(EMAIL, SIGNUP);
	}

	@Test
	void 보내지_못해_지운_코드는_간격에_잡히지_않는다() {
		IssuedEmailCode issued = service.issue(EMAIL, SIGNUP);
		service.discard(issued.id());

		service.issue(EMAIL, SIGNUP);
	}

	@Test
	void 하루가_지난_코드만_정리한다() {
		service.issue(EMAIL, SIGNUP);
		clock.advance(Duration.ofHours(23));
		IssuedEmailCode recent = service.issue("recent@example.com", SIGNUP);
		clock.advance(Duration.ofHours(1).plusSeconds(1));

		assertThat(service.purgeOld()).isEqualTo(1);
		assertThat(repository.findAll()).extracting(EmailCode::getId).containsExactly(recent.id());
	}

	@Test
	void 탈퇴하면_그_이메일의_코드를_모두_지운다() {
		service.issue(EMAIL, SIGNUP);
		service.issue(EMAIL, EmailCodePurpose.PASSWORD_RESET);
		IssuedEmailCode other = service.issue("other@example.com", SIGNUP);

		service.deleteAllOf(EMAIL);

		assertThat(repository.findAll()).extracting(EmailCode::getId).containsExactly(other.id());
	}
}
