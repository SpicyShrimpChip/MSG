package com.msg.backend.global.mail;

/** 메일을 보내지 못했다(SMTP 서버에 닿지 못함·인증 실패·거절). 원인 메시지에 받는 주소가 들어 있을 수 있어 그대로 응답하지 않는다. */
public class EmailSendException extends RuntimeException {

	public EmailSendException(String message, Throwable cause) {
		super(message, cause);
	}
}
