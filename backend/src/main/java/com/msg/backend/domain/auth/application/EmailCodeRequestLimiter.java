package com.msg.backend.domain.auth.application;

import com.msg.backend.global.error.BusinessException;
import java.time.Clock;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * 한 IP에서 인증 코드 메일을 너무 많이 요청하는 것을 막는다 (app.auth.email-code-request). 이메일 하나당 간격·하루 수는
 * {@link EmailCodeService}가 막고, 이것은 여러 이메일로 메일을 대량으로 보내게 하는 것을 막는다. 성공·실패와 상관없이 센다.
 * 세는 방법은 {@link IpAttemptWindow}
 */
@Component
public class EmailCodeRequestLimiter {

	static final String TOO_MANY_MESSAGE_FORMAT = "같은 곳에서 인증 코드 요청이 너무 많아요. %d분 뒤 다시 시도해 주세요.";

	private final IpAttemptWindow window;

	public EmailCodeRequestLimiter(AuthProperties authProperties, Clock clock) {
		AuthProperties.EmailCodeRequest config = authProperties.emailCodeRequest();
		this.window = new IpAttemptWindow(config.maxPerIp(), config.window(), clock);
	}

	/** 요청 한 번을 센다. 이 IP가 기간 안에 이미 상한만큼 요청했으면 세지 않고 429 */
	public void acquire(String ip) {
		long minutes = window.acquire(ip);
		if (minutes > 0) {
			throw new BusinessException(HttpStatus.TOO_MANY_REQUESTS, TOO_MANY_MESSAGE_FORMAT.formatted(minutes));
		}
	}
}
