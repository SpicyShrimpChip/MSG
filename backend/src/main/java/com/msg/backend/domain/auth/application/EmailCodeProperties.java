package com.msg.backend.domain.auth.application;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * 이메일 인증 코드 (app.email-code). 6자리 코드라 찍어 맞히지 못하게 틀린 횟수와 유효 시간을 짧게 둔다
 * (5번이면 맞힐 확률 20만분의 1). 메일 폭탄을 막으려고 같은 이메일·용도의 발송 간격과 24시간 발송 수를 제한한다.
 *
 * @param ttl             코드를 쓸 수 있는 시간
 * @param maxAttempts     한 코드에 틀릴 수 있는 횟수. 닿으면 맞는 코드도 받지 않는다
 * @param resendCooldown  같은 이메일·용도로 다시 보내기까지 기다리는 시간
 * @param dailyLimit      같은 이메일·용도로 24시간 동안 보낼 수 있는 수. 0 이하면 제한 없음
 * @param cleanupInterval 24시간이 지난 코드를 지우는 주기
 */
@ConfigurationProperties(prefix = "app.email-code")
public record EmailCodeProperties(Duration ttl, int maxAttempts, Duration resendCooldown, int dailyLimit,
		Duration cleanupInterval) {
}
