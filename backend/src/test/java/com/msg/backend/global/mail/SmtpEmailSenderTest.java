package com.msg.backend.global.mail;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import jakarta.mail.Session;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Properties;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;

// SMTP 발송: 주소·보내는 주소가 모두 있어야 켜지고, 보낸 사람 이름·UTF-8 제목이 들어가며, 실패는 EmailSendException
class SmtpEmailSenderTest {

	private static final EmailMessage MESSAGE = new EmailMessage("to@example.com", "[MSG] 회원가입 인증 코드 123456", "본문 123456", null);

	private final JavaMailSender javaMailSender = mock(JavaMailSender.class);

	@Test
	void SMTP_주소나_보내는_주소가_비면_꺼진다() {
		assertThat(sender(new EmailProperties("noreply@mystudyguide.dev", "MSG", false), "").enabled()).isFalse();
		assertThat(sender(new EmailProperties("", "MSG", false), "smtp.example.com").enabled()).isFalse();
		assertThat(sender(new EmailProperties(null, "MSG", false), "smtp.example.com").enabled()).isFalse();
		assertThat(sender(new EmailProperties("noreply@mystudyguide.dev", "MSG", false), "smtp.example.com").enabled()).isTrue();
	}

	@Test
	void 꺼져_있으면_보내지_않고_예외() {
		SmtpEmailSender sender = sender(new EmailProperties("", "MSG", false), "");

		assertThatThrownBy(() -> sender.send(MESSAGE)).isInstanceOf(EmailSendException.class);
		verify(javaMailSender, never()).send(any(MimeMessage.class));
	}

	@Test
	void 로그_전용이면_SMTP_없이도_켜지고_보내지_않는다() {
		SmtpEmailSender sender = sender(new EmailProperties("", "MSG", true), "");

		assertThat(sender.enabled()).isTrue();
		sender.send(MESSAGE);
		verify(javaMailSender, never()).send(any(MimeMessage.class));
	}

	@Test
	void 보낸_사람_이름과_제목과_본문을_UTF_8로_넣는다() throws Exception {
		when(javaMailSender.createMimeMessage()).thenReturn(new MimeMessage(Session.getInstance(new Properties())));
		SmtpEmailSender sender = sender(new EmailProperties("noreply@mystudyguide.dev", "MSG", false), "smtp.example.com");

		sender.send(MESSAGE);

		ArgumentCaptor<MimeMessage> captor = ArgumentCaptor.forClass(MimeMessage.class);
		verify(javaMailSender).send(captor.capture());
		MimeMessage sent = captor.getValue();
		InternetAddress from = (InternetAddress) sent.getFrom()[0];
		assertThat(from.getAddress()).isEqualTo("noreply@mystudyguide.dev");
		assertThat(from.getPersonal()).isEqualTo("MSG");
		assertThat(sent.getAllRecipients()).extracting(Object::toString).containsExactly("to@example.com");
		assertThat(sent.getSubject()).isEqualTo(MESSAGE.subject());
		assertThat(sent.getContent()).isEqualTo(MESSAGE.text());
	}

	@Test
	void HTML이_있으면_글자_본문과_HTML을_함께_보낸다() throws Exception {
		when(javaMailSender.createMimeMessage()).thenReturn(new MimeMessage(Session.getInstance(new Properties())));
		SmtpEmailSender sender = sender(new EmailProperties("noreply@mystudyguide.dev", "MSG", false), "smtp.example.com");

		sender.send(new EmailMessage("to@example.com", "제목", "본문 123456", "<p>본문 123456</p>"));

		ArgumentCaptor<MimeMessage> captor = ArgumentCaptor.forClass(MimeMessage.class);
		verify(javaMailSender).send(captor.capture());
		MimeMessage sent = captor.getValue();
		sent.saveChanges();
		ByteArrayOutputStream raw = new ByteArrayOutputStream();
		sent.writeTo(raw);
		String mime = raw.toString(StandardCharsets.UTF_8);
		assertThat(mime).contains("multipart/alternative", "text/plain", "text/html");
	}

	@Test
	void 메일_서버가_거절하면_EmailSendException() {
		when(javaMailSender.createMimeMessage()).thenReturn(new MimeMessage(Session.getInstance(new Properties())));
		doThrow(new MailSendException("거절")).when(javaMailSender).send(any(MimeMessage.class));
		SmtpEmailSender sender = sender(new EmailProperties("noreply@mystudyguide.dev", "MSG", false), "smtp.example.com");

		assertThatThrownBy(() -> sender.send(MESSAGE)).isInstanceOf(EmailSendException.class);
	}

	@SuppressWarnings("unchecked")
	private SmtpEmailSender sender(EmailProperties properties, String host) {
		ObjectProvider<JavaMailSender> provider = mock(ObjectProvider.class);
		when(provider.getIfAvailable()).thenReturn(javaMailSender);
		return new SmtpEmailSender(properties, host, provider);
	}
}
