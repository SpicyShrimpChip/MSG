package com.msg.backend.support;

import com.msg.backend.global.mail.EmailMessage;
import com.msg.backend.global.mail.EmailSendException;
import com.msg.backend.global.mail.EmailSender;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * 통합 테스트의 메일 발송. 실제 메일 서버를 부르지 않고 보낸 메일을 모아 둔다(개발자 PC의 backend/.env에 MAIL_* 값이 있어도).
 * 테스트마다 reset()으로 비운다. 꺼짐·발송 실패를 흉내 낼 수 있다.
 */
public class RecordingEmailSender implements EmailSender {

	private static final Pattern CODE = Pattern.compile("인증 코드: (\\d{6})");

	private final List<EmailMessage> sent = new ArrayList<>();
	private boolean enabled = true;
	private boolean failing;

	public synchronized void reset() {
		sent.clear();
		enabled = true;
		failing = false;
	}

	public synchronized void disable() {
		enabled = false;
	}

	public synchronized void failSending() {
		failing = true;
	}

	public synchronized List<EmailMessage> sent() {
		return List.copyOf(sent);
	}

	/** 이 주소로 마지막에 보낸 인증 코드 */
	public synchronized String lastCodeTo(String email) {
		for (int i = sent.size() - 1; i >= 0; i--) {
			EmailMessage message = sent.get(i);
			if (message.to().equals(email)) {
				Matcher matcher = CODE.matcher(message.text());
				if (matcher.find()) {
					return matcher.group(1);
				}
			}
		}
		throw new AssertionError(email + "로 보낸 인증 코드가 없다");
	}

	@Override
	public synchronized boolean enabled() {
		return enabled;
	}

	@Override
	public synchronized void send(EmailMessage message) {
		if (!enabled || failing) {
			throw new EmailSendException("테스트: 메일을 보내지 못함", null);
		}
		sent.add(message);
	}
}
