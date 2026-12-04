package com.msg.backend.domain.auth.application;

import com.msg.backend.global.error.BusinessException;
import java.time.Clock;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * 한 IP에서 짧은 시간에 가입을 너무 많이 시도하는 것을 막는다 (app.auth.signup-attempt). 계정을 많이 만들어 하루 AI 몫을
 * 여러 번 받거나, 가입 응답으로 이미 가입한 이메일을 대량으로 확인하는 것을 느리게 한다. 이메일 가입과 카카오 가입 마무리를 함께 센다.
 * 학교·회사처럼 여러 사람이 같은 IP로 가입할 수 있어 기준을 넉넉히 둔다. 성공·실패와 상관없이 컨트롤러에 닿은 시도를 센다.
 * 프록시 뒤의 실제 IP는 server.forward-headers-strategy(운영)로 읽는다. 세는 방법은 {@link IpAttemptWindow}
 */
@Component
public class SignupAttemptLimiter {

	static final String TOO_MANY_MESSAGE_FORMAT = "같은 곳에서 가입 시도가 너무 많아요. %d분 뒤 다시 시도해 주세요.";

	private final IpAttemptWindow window;

	public SignupAttemptLimiter(AuthProperties authProperties, Clock clock) {
		AuthProperties.SignupAttempt config = authProperties.signupAttempt();
		this.window = new IpAttemptWindow(config.maxPerIp(), config.window(), clock);
	}

	/** 시도 한 번을 센다. 이 IP가 기간 안에 이미 상한만큼 시도했으면 세지 않고 429 */
	public void acquire(String ip) {
		long minutes = window.acquire(ip);
		if (minutes > 0) {
			throw new BusinessException(HttpStatus.TOO_MANY_REQUESTS, TOO_MANY_MESSAGE_FORMAT.formatted(minutes));
		}
	}
}
