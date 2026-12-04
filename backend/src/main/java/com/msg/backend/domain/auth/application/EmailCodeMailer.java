package com.msg.backend.domain.auth.application;

import com.msg.backend.domain.auth.application.EmailCodeService.IssuedEmailCode;
import com.msg.backend.domain.auth.entity.EmailCodePurpose;
import com.msg.backend.global.error.BusinessException;
import com.msg.backend.global.mail.EmailMessage;
import com.msg.backend.global.mail.EmailSendException;
import com.msg.backend.global.mail.EmailSender;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * 인증 코드를 만들어 메일로 보낸다. 코드 저장(EmailCodeService 트랜잭션)이 끝난 뒤 메일 서버를 부르므로
 * 트랜잭션 안에서 부르지 않는다(컨트롤러에서 부른다). 보내지 못하면 만든 코드를 지우고 503.
 */
@Component
public class EmailCodeMailer {

	static final String UNAVAILABLE_MESSAGE = "지금은 인증 메일을 보낼 수 없어요. 잠시 뒤 다시 시도해 주세요.";

	private final EmailCodeService codeService;
	private final EmailSender emailSender;
	private final FrontendProperties frontend;

	public EmailCodeMailer(EmailCodeService codeService, EmailSender emailSender, FrontendProperties frontend) {
		this.codeService = codeService;
		this.emailSender = emailSender;
		this.frontend = frontend;
	}

	/** 메일을 보낼 수 있게 설정됐는지. false면 인증 코드가 필요한 기능을 끈다 */
	public boolean available() {
		return emailSender.enabled();
	}

	/** 코드를 만들어 보내고 그 코드의 남은 시간을 돌려준다. 다시 보내기 간격·발송 수에 걸리면 429, 메일이 꺼져 있거나 보내지 못하면 503 */
	public EmailCodeTiming sendCode(String email, EmailCodePurpose purpose) {
		if (!available()) {
			throw new BusinessException(HttpStatus.SERVICE_UNAVAILABLE, UNAVAILABLE_MESSAGE);
		}
		IssuedEmailCode issued = codeService.issue(email, purpose);
		try {
			emailSender.send(message(issued, purpose));
		} catch (EmailSendException e) {
			codeService.discard(issued.id());
			throw new BusinessException(HttpStatus.SERVICE_UNAVAILABLE, UNAVAILABLE_MESSAGE);
		}
		return codeService.freshTiming();
	}

	EmailMessage message(IssuedEmailCode issued, EmailCodePurpose purpose) {
		long minutes = issued.ttl().toMinutes();
		String text = """
				MSG(My Study Guide) %s 인증 코드예요.

				인증 코드: %s

				이 코드는 %d분 동안 한 번만 쓸 수 있어요. 화면에 코드를 입력해 주세요.
				직접 요청하지 않았다면 이 메일은 무시해 주세요. 누군가 이메일 주소를 잘못 입력했을 수 있어요.
				MSG는 메일이나 전화로 인증 코드를 묻지 않아요. 코드를 다른 사람에게 알려 주지 마세요.

				이 메일은 보내기 전용이라 답장을 받지 않아요.
				%s
				""".formatted(purpose.label(), issued.code(), minutes, frontend.baseUrl());
		return new EmailMessage(issued.email(), "[MSG] " + purpose.label() + " 인증 코드 " + issued.code(), text);
	}
}
