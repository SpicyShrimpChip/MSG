package com.msg.backend.global.mail;

/**
 * 메일 보내기. 실제 구현은 {@link SmtpEmailSender}이고, 통합 테스트는 보낸 메일을 모아 두는 가짜로 바꾼다.
 * 외부 서버를 부르므로 DB 트랜잭션 안에서 부르지 않는다(docs/wiki/backend.md "afterCommit에서 외부 API").
 */
public interface EmailSender {

	/** 메일을 보낼 수 있게 설정됐는지. false면 메일이 필요한 기능을 끈다 */
	boolean enabled();

	/** 보낸다. 꺼져 있거나 보내지 못하면 {@link EmailSendException} */
	void send(EmailMessage message);
}
