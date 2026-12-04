package com.msg.backend.support;

import com.msg.backend.domain.auth.application.EmailCodeMailer;
import com.msg.backend.domain.auth.application.EmailVerificationPolicy;
import com.msg.backend.domain.auth.application.EmailVerificationProperties;

/**
 * 통합 테스트에서 이메일 인증 스위치(app.email-verification.signup·login)를 테스트마다 켜고 끈다.
 * 설정값을 바꾸려고 컨텍스트를 새로 띄우지 않게 한다. 기본은 설정값(테스트에서는 꺼짐)이고, 테스트가 끝나면 reset()으로 되돌린다.
 * 켜도 메일 기능(RecordingEmailSender)이 꺼져 있으면 쓰지 않는 것은 실제와 같다.
 */
public class SwitchableEmailVerificationPolicy extends EmailVerificationPolicy {

	private volatile boolean signupOn;
	private volatile boolean loginOn;

	public SwitchableEmailVerificationPolicy(EmailVerificationProperties properties, EmailCodeMailer mailer) {
		super(properties, mailer);
	}

	public void enableSignup() {
		signupOn = true;
	}

	public void enableLogin() {
		loginOn = true;
	}

	public void reset() {
		signupOn = false;
		loginOn = false;
	}

	@Override
	public boolean signupRequired() {
		return signupOn ? passwordResetAvailable() : super.signupRequired();
	}

	@Override
	public boolean loginRequired() {
		return loginOn ? passwordResetAvailable() : super.loginRequired();
	}
}
