package com.msg.backend.domain.auth.application;

import com.msg.backend.domain.auth.entity.EmailCodePurpose;
import com.msg.backend.domain.user.application.RejoinRestriction;
import com.msg.backend.domain.user.dao.UserRepository;
import com.msg.backend.global.common.Emails;
import com.msg.backend.global.error.BusinessException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

/**
 * 이메일 가입 인증: 가입 전에 그 이메일로 받은 코드를 확인한다(app.email-verification.signup).
 * 코드를 보내기 전에 이미 가입한 이메일(409)·탈퇴 뒤 재가입 제한(409)을 먼저 막아, 가입할 수 없는 이메일로 메일을 보내지 않는다.
 * 메일 서버와 코드 확인(EmailCodeService.verify, 따로 커밋)은 트랜잭션 밖에서 부른다(컨트롤러에서 부른다).
 */
@Component
public class SignupEmailVerification {

	static final String NOT_REQUIRED_MESSAGE = "지금은 이메일 인증 없이 가입할 수 있어요. 화면을 새로고침해 주세요.";
	static final String CODE_REQUIRED_MESSAGE = "이메일로 받은 인증 코드를 입력해 주세요.";

	private final EmailVerificationPolicy policy;
	private final EmailCodeMailer mailer;
	private final EmailCodeService codeService;
	private final UserRepository userRepository;
	private final RejoinRestriction rejoinRestriction;

	public SignupEmailVerification(EmailVerificationPolicy policy, EmailCodeMailer mailer, EmailCodeService codeService,
			UserRepository userRepository, RejoinRestriction rejoinRestriction) {
		this.policy = policy;
		this.mailer = mailer;
		this.codeService = codeService;
		this.userRepository = userRepository;
		this.rejoinRestriction = rejoinRestriction;
	}

	/** 가입 인증 코드를 보낸다. 인증이 꺼져 있으면 400, 이미 가입했거나 재가입 제한이면 409, 간격·발송 수 429, 보내지 못하면 503 */
	public EmailCodeTiming sendCode(String rawEmail) {
		if (!policy.signupRequired()) {
			throw new BusinessException(HttpStatus.BAD_REQUEST, NOT_REQUIRED_MESSAGE);
		}
		String email = Emails.normalize(rawEmail);
		if (userRepository.existsByEmail(email)) {
			throw new BusinessException(HttpStatus.CONFLICT, AuthService.DUPLICATE_EMAIL_MESSAGE);
		}
		rejoinRestriction.ensureCanJoin(email);
		return mailer.sendCode(email, EmailCodePurpose.SIGNUP);
	}

	/**
	 * 가입 요청의 코드를 확인한다. 인증이 켜져 있으면 맞는 코드여야 하고(아니면 400) true를, 꺼져 있으면 코드를 보지 않고 false를 돌려준다.
	 * true면 가입한 계정을 이메일 확인됨으로 만든다.
	 */
	public boolean confirm(String rawEmail, String code) {
		if (!policy.signupRequired()) {
			return false;
		}
		if (!StringUtils.hasText(code)) {
			throw new BusinessException(HttpStatus.BAD_REQUEST, CODE_REQUIRED_MESSAGE);
		}
		codeService.verify(Emails.normalize(rawEmail), EmailCodePurpose.SIGNUP, code).orThrow();
		return true;
	}
}
