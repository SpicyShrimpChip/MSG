package com.msg.backend.global.mail;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import java.io.UnsupportedEncodingException;
import java.nio.charset.StandardCharsets;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Component;

/**
 * SMTP로 메일을 보낸다. 운영은 Amazon SES 시드니 리전의 SMTP 엔드포인트(587, STARTTLS)이고 주소·계정은 spring.mail.*
 * (환경변수 MAIL_HOST·MAIL_USERNAME·MAIL_PASSWORD)로 받는다. SMTP 주소나 보내는 주소가 비면 꺼진다.
 * app.mail.log-only가 켜져 있으면(로컬 개발) 보내지 않고 로그에만 남긴다.
 *
 * <p>로그에 받는 주소·본문을 남기지 않는다(본문에 인증 코드가 있다). 로그 전용 모드만 예외로, 로컬에서 코드를 확인하려고 남긴다.
 */
@Slf4j
@Component
public class SmtpEmailSender implements EmailSender {

	private final EmailProperties properties;
	private final String smtpHost;
	private final ObjectProvider<JavaMailSender> mailSender;

	public SmtpEmailSender(EmailProperties properties, @Value("${spring.mail.host:}") String smtpHost,
			ObjectProvider<JavaMailSender> mailSender) {
		this.properties = properties;
		this.smtpHost = smtpHost;
		this.mailSender = mailSender;
	}

	@Override
	public boolean enabled() {
		return properties.logOnly() || (hasText(smtpHost) && hasText(properties.from()));
	}

	@Override
	public void send(EmailMessage message) {
		if (properties.logOnly()) {
			log.info("[메일 로그 전용 모드: 실제로 보내지 않음] 받는 주소={} 제목={}\n{}", message.to(), message.subject(), message.text());
			return;
		}
		JavaMailSender sender = mailSender.getIfAvailable();
		if (!enabled() || sender == null) {
			throw new EmailSendException("메일 발송이 설정되지 않았다", null);
		}
		try {
			MimeMessage mime = sender.createMimeMessage();
			boolean hasHtml = message.html() != null;
			MimeMessageHelper helper = new MimeMessageHelper(mime, hasHtml, StandardCharsets.UTF_8.name());
			helper.setFrom(properties.from(), properties.fromName());
			helper.setTo(message.to());
			helper.setSubject(message.subject());
			if (hasHtml) {
				helper.setText(message.text(), message.html());
			} else {
				helper.setText(message.text(), false);
			}
			sender.send(mime);
		} catch (MailException | MessagingException | UnsupportedEncodingException e) {
			// 예외 메시지에 받는 주소가 들어 있을 수 있어 종류만 남긴다
			log.warn("메일을 보내지 못했다: {}", e.getClass().getSimpleName());
			throw new EmailSendException("메일을 보내지 못했다", e);
		}
	}

	private static boolean hasText(String value) {
		return value != null && !value.isBlank();
	}
}
