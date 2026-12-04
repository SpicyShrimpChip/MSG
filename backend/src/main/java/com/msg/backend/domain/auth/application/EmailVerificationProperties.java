package com.msg.backend.domain.auth.application;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * 이메일 인증을 켜는 스위치 (app.email-verification). 실제 메일이 오는 것을 확인한 뒤에 켠다.
 * 메일 기능이 꺼져 있으면(MAIL_HOST·MAIL_FROM 없음) 켜 두어도 받지 않는다(EmailVerificationPolicy).
 *
 * @param signup 이메일 가입 때 인증 코드를 받는다. 끄면 코드 없이 가입하고 이메일은 확인하지 않은 상태로 남는다
 * @param login  이메일을 확인하지 않은 비밀번호 계정이 로그인할 때 한 번 인증 코드를 받는다. 남의 이메일로 먼저 가입한 계정을 막는다
 */
@ConfigurationProperties(prefix = "app.email-verification")
public record EmailVerificationProperties(boolean signup, boolean login) {
}
