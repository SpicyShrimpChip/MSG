package com.msg.backend.domain.auth.application;

import com.msg.backend.domain.auth.dao.EmailCodeRepository;
import com.msg.backend.domain.auth.entity.EmailCode;
import com.msg.backend.domain.auth.entity.EmailCodePurpose;
import com.msg.backend.global.common.Emails;
import com.msg.backend.global.error.BusinessException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.regex.Pattern;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Limit;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * 이메일 인증 코드 만들기·확인 (email_code, app.email-code). 메일 보내기는 {@link EmailCodeMailer}가 이 서비스의 트랜잭션이
 * 끝난 뒤에 한다(외부 서버를 기다리는 동안 DB 연결을 잡지 않게).
 *
 * <ul>
 * <li>코드는 6자리 숫자이고 원문은 저장하지 않는다(BCrypt). 같은 이메일·용도는 가장 최근 코드 하나만 쓸 수 있다.</li>
 * <li>틀린 횟수가 max-attempts에 닿으면 맞는 코드도 받지 않는다. 쓴 코드·만료된 코드도 받지 않는다.</li>
 * <li>확인 기록(틀린 횟수, 쓴 시각)은 호출한 쪽의 트랜잭션과 따로 저장한다. 호출한 쪽이 예외로 되돌려도 틀린 횟수는 남는다.</li>
 * </ul>
 */
@Slf4j
@Component
public class EmailCodeService {

	private static final Pattern CODE_FORMAT = Pattern.compile("\\d{6}");
	private static final Duration DAY = Duration.ofHours(24);

	private final SecureRandom random = new SecureRandom();
	private final EmailCodeRepository repository;
	private final EmailCodeProperties properties;
	private final PasswordEncoder passwordEncoder;
	private final Clock clock;

	public EmailCodeService(EmailCodeRepository repository, EmailCodeProperties properties, PasswordEncoder passwordEncoder,
			Clock clock) {
		this.repository = repository;
		this.properties = properties;
		this.passwordEncoder = passwordEncoder;
		this.clock = clock;
	}

	/** 새로 만든 코드. code는 메일에만 쓰고 저장·로그에 남기지 않는다 */
	public record IssuedEmailCode(Long id, String email, String code, Duration ttl) {

		@Override
		public String toString() {
			return "IssuedEmailCode[id=" + id + "]";
		}
	}

	/**
	 * 코드를 새로 만든다. 다시 보내기 간격 안이거나 24시간 발송 수를 다 썼으면 429.
	 * 새 코드가 생기면 같은 이메일·용도의 이전 코드는 쓸 수 없다(가장 최근 코드만 확인한다).
	 */
	@Transactional
	public IssuedEmailCode issue(String rawEmail, EmailCodePurpose purpose) {
		String email = Emails.normalize(rawEmail);
		LocalDateTime now = now();
		checkCooldown(email, purpose, now);
		if (properties.dailyLimit() > 0
				&& repository.countByEmailAndPurposeAndCreatedAtAfter(email, purpose, now.minus(DAY)) >= properties.dailyLimit()) {
			throw new BusinessException(HttpStatus.TOO_MANY_REQUESTS,
					"이 이메일로 24시간 동안 받을 수 있는 인증 코드(" + properties.dailyLimit() + "번)를 다 받았어요. 나중에 다시 시도해 주세요.");
		}
		String code = "%06d".formatted(random.nextInt(1_000_000));
		EmailCode saved = repository.save(new EmailCode(email, purpose, passwordEncoder.encode(code), now,
				now.plus(properties.ttl())));
		return new IssuedEmailCode(saved.getId(), email, code, properties.ttl());
	}

	/** 방금 보낸 코드의 남은 시간(설정값 그대로) */
	public EmailCodeTiming freshTiming() {
		return new EmailCodeTiming(properties.ttl().toSeconds(), properties.resendCooldown().toSeconds());
	}

	/**
	 * 가장 최근 코드의 남은 시간. 새로 보내지 않고 이미 보낸 코드를 쓰게 할 때(로그인 확인 코드의 다시 보내기 간격 안) 쓴다.
	 * 코드가 없으면 설정값을 돌려준다
	 */
	@Transactional(readOnly = true)
	public EmailCodeTiming timingOf(String rawEmail, EmailCodePurpose purpose) {
		LocalDateTime now = now();
		return repository.findFirstByEmailAndPurposeOrderByCreatedAtDescIdDesc(Emails.normalize(rawEmail), purpose)
				.map(code -> new EmailCodeTiming(secondsUntil(now, code.getCreatedAt().plus(properties.ttl())),
						secondsUntil(now, code.getCreatedAt().plus(properties.resendCooldown()))))
				.orElseGet(this::freshTiming);
	}

	// 남은 시간을 초로 올림한다(0 미만은 0)
	private static long secondsUntil(LocalDateTime now, LocalDateTime until) {
		long millis = Duration.between(now, until).toMillis();
		return millis <= 0 ? 0 : (millis + 999) / 1000;
	}

	/** 메일을 보내지 못한 코드를 지운다. 사용자가 받지 못한 코드가 다시 보내기 간격·발송 수에 잡히지 않게 */
	@Transactional
	public void discard(Long id) {
		repository.deleteById(id);
	}

	/**
	 * 코드를 확인한다. 맞으면 그 코드를 쓴 것으로 표시한다(한 번만 쓸 수 있다).
	 * 호출한 쪽 트랜잭션과 따로 커밋해, 결과로 예외를 던져도 틀린 횟수가 되돌아가지 않는다.
	 */
	@Transactional(propagation = Propagation.REQUIRES_NEW)
	public EmailCodeCheck verify(String rawEmail, EmailCodePurpose purpose, String code) {
		String email = Emails.normalize(rawEmail);
		LocalDateTime now = now();
		List<EmailCode> latest = repository.findLatestForUpdate(email, purpose, Limit.of(1));
		if (latest.isEmpty() || !latest.get(0).isUsable(now)) {
			return EmailCodeCheck.EXPIRED;
		}
		EmailCode emailCode = latest.get(0);
		if (emailCode.getAttempts() >= properties.maxAttempts()) {
			return EmailCodeCheck.TOO_MANY_ATTEMPTS;
		}
		String input = code == null ? "" : code.strip();
		if (CODE_FORMAT.matcher(input).matches() && passwordEncoder.matches(input, emailCode.getCodeHash())) {
			emailCode.consume(now);
			return EmailCodeCheck.VALID;
		}
		emailCode.recordFailure();
		return emailCode.getAttempts() >= properties.maxAttempts() ? EmailCodeCheck.TOO_MANY_ATTEMPTS : EmailCodeCheck.INVALID;
	}

	/** 탈퇴할 때 그 이메일의 코드를 모두 지운다(탈퇴 트랜잭션 안). email은 저장된 그대로(정규화된 값)다 */
	@Transactional
	public void deleteAllOf(String email) {
		repository.deleteAllByEmail(email);
	}

	/** 24시간이 지난 코드를 지운다(하루 발송 수를 셀 때만 필요하다). 지운 수를 돌려준다 */
	@Scheduled(fixedDelayString = "${app.email-code.cleanup-interval}", initialDelayString = "${app.email-code.cleanup-interval}")
	@Transactional
	public int purgeOld() {
		int deleted = repository.deleteCreatedBefore(now().minus(DAY));
		if (deleted > 0) {
			log.info("24시간이 지난 인증 코드 {}건을 지웠다", deleted);
		}
		return deleted;
	}

	private void checkCooldown(String email, EmailCodePurpose purpose, LocalDateTime now) {
		Optional<EmailCode> last = repository.findFirstByEmailAndPurposeOrderByCreatedAtDescIdDesc(email, purpose);
		if (last.isEmpty()) {
			return;
		}
		Duration wait = Duration.between(now, last.get().getCreatedAt().plus(properties.resendCooldown()));
		if (!wait.isNegative() && !wait.isZero()) {
			long seconds = Math.max(1, (wait.toMillis() + 999) / 1000);
			throw new BusinessException(HttpStatus.TOO_MANY_REQUESTS, "인증 코드는 " + seconds + "초 뒤에 다시 받을 수 있어요.");
		}
	}

	private LocalDateTime now() {
		// DB 열(TIMESTAMP(6))과 같은 정밀도로 맞춘다 (docs/wiki/backend.md "저장 직후 응답의 시각")
		return LocalDateTime.now(clock).truncatedTo(ChronoUnit.MICROS);
	}
}
