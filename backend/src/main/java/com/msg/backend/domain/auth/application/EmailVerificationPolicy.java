package com.msg.backend.domain.auth.application;

import org.springframework.stereotype.Component;

/** 이메일 인증 기능을 지금 쓸 수 있는지. 스위치(app.email-verification)와 메일 기능(EmailCodeMailer.available)이 둘 다 켜져야 한다 */
@Component
public class EmailVerificationPolicy {

	private final EmailVerificationProperties properties;
	private final EmailCodeMailer mailer;

	public EmailVerificationPolicy(EmailVerificationProperties properties, EmailCodeMailer mailer) {
		this.properties = properties;
		this.mailer = mailer;
	}

	/** 이메일 가입에 인증 코드가 필요한지 */
	public boolean signupRequired() {
		return properties.signup() && mailer.available();
	}

	/** 이메일을 확인하지 않은 비밀번호 계정이 로그인할 때 인증 코드가 필요한지 */
	public boolean loginRequired() {
		return properties.login() && mailer.available();
	}

	/** 비밀번호 재설정 메일을 보낼 수 있는지 */
	public boolean passwordResetAvailable() {
		return mailer.available();
	}
}
