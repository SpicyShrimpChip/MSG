package com.msg.backend.domain.auth.application;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.msg.backend.global.error.BusinessException;
import com.msg.backend.support.MutableClock;
import java.time.Duration;
import org.junit.jupiter.api.Test;

// 한 IP의 인증 코드 메일 요청 수 (app.auth.email-code-request). 세는 방법은 가입 시도 제한과 같다(SignupAttemptLimiterTest)
class EmailCodeRequestLimiterTest {

	private static final String IP = "10.0.0.1";

	private final MutableClock clock = new MutableClock();

	@Test
	void 상한만큼_요청하면_막고_기간이_지나면_풀린다() {
		EmailCodeRequestLimiter limiter = limiter(2);
		limiter.acquire(IP);
		limiter.acquire(IP);

		assertThatThrownBy(() -> limiter.acquire(IP))
				.isInstanceOf(BusinessException.class)
				.hasMessage("같은 곳에서 인증 코드 요청이 너무 많아요. 60분 뒤 다시 시도해 주세요.");
		assertThatCode(() -> limiter.acquire("10.0.0.2")).doesNotThrowAnyException();

		clock.advance(Duration.ofHours(1));
		assertThatCode(() -> limiter.acquire(IP)).doesNotThrowAnyException();
	}

	@Test
	void 설정이_없으면_막지_않는다() {
		EmailCodeRequestLimiter limiter = new EmailCodeRequestLimiter(
				new AuthProperties(Duration.ofDays(14), Duration.ZERO, null, null, null, null), clock);

		for (int i = 0; i < 100; i++) {
			limiter.acquire(IP);
		}
	}

	private EmailCodeRequestLimiter limiter(int maxPerIp) {
		return new EmailCodeRequestLimiter(new AuthProperties(Duration.ofDays(14), Duration.ZERO, null, null, null,
				new AuthProperties.EmailCodeRequest(maxPerIp, Duration.ofHours(1))), clock);
	}
}
