package com.msg.backend.domain.auth.application;

import com.msg.backend.domain.auth.dao.RefreshTokenRepository;
import com.msg.backend.domain.auth.dto.PasswordResetRequest;
import com.msg.backend.domain.auth.entity.EmailCodePurpose;
import com.msg.backend.domain.user.dao.UserRepository;
import com.msg.backend.domain.user.entity.User;
import com.msg.backend.global.common.Emails;
import com.msg.backend.global.error.BusinessException;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * 비밀번호 재설정: 가입한 이메일로 받은 인증 코드를 확인하고 새 비밀번호로 바꾼다(임시 비밀번호는 보내지 않는다).
 *
 * <ul>
 * <li>코드는 비밀번호가 있는 계정에만 보낸다. 소셜(카카오·구글)로만 가입한 계정과 없는 이메일에는 보내지 않고, 응답은 같다.
 * 가입 여부는 회원가입(409)에서도 알 수 있어 완전히 숨기지는 않고, 문구만 같게 둔다.
 * 없는 이메일의 코드 줄은 만들지 않는다(회원이 아닌 사람의 이메일을 저장하지 않게).</li>
 * <li>바꾸면 그 계정의 모든 로그인 세션을 끝낸다. 남이 먼저 가입한 이메일이면 주인이 비밀번호를 바꿔 되찾고 그 사람을 내보낸다.</li>
 * <li>메일 서버는 트랜잭션 밖에서 부르고(EmailCodeMailer), 코드 확인은 따로 커밋한다(EmailCodeService.verify).</li>
 * </ul>
 */
@Service
public class PasswordResetService {

	public static final String CODE_SENT_MESSAGE = "입력한 이메일로 가입한 계정이 있으면 인증 코드를 보냈어요. 메일함을 확인해 주세요.";
	static final String PASSWORD_MISMATCH_MESSAGE = "새 비밀번호가 서로 달라요. 다시 확인해 주세요.";

	private final UserRepository userRepository;
	private final RefreshTokenRepository refreshTokenRepository;
	private final EmailCodeService codeService;
	private final EmailCodeMailer mailer;
	private final LoginAttemptLimiter loginAttemptLimiter;
	private final PasswordEncoder passwordEncoder;
	private final TransactionTemplate transaction;
	private final Clock clock;

	public PasswordResetService(UserRepository userRepository, RefreshTokenRepository refreshTokenRepository,
			EmailCodeService codeService, EmailCodeMailer mailer, LoginAttemptLimiter loginAttemptLimiter,
			PasswordEncoder passwordEncoder, PlatformTransactionManager transactionManager, Clock clock) {
		this.userRepository = userRepository;
		this.refreshTokenRepository = refreshTokenRepository;
		this.codeService = codeService;
		this.mailer = mailer;
		this.loginAttemptLimiter = loginAttemptLimiter;
		this.passwordEncoder = passwordEncoder;
		this.transaction = new TransactionTemplate(transactionManager);
		this.clock = clock;
	}

	/**
	 * 비밀번호가 있는 계정이면 인증 코드를 보낸다. 메일이 꺼져 있으면 가입 여부와 상관없이 503.
	 * 다시 보내기 간격·하루 발송 수에 걸리면 429, 보내지 못하면 503 (EmailCodeMailer)
	 */
	public EmailCodeTiming sendCode(String rawEmail) {
		if (!mailer.available()) {
			throw new BusinessException(HttpStatus.SERVICE_UNAVAILABLE, EmailCodeMailer.UNAVAILABLE_MESSAGE);
		}
		String email = Emails.normalize(rawEmail);
		Optional<User> user = userRepository.findByEmail(email);
		if (user.isPresent() && user.get().hasPassword()) {
			mailer.sendCode(email, EmailCodePurpose.PASSWORD_RESET);
		}
		// 계정이 없거나 보내지 않은 경우에도 같은 값을 준다(응답으로 가입 여부를 알 수 없게)
		return codeService.freshTiming();
	}

	/**
	 * 코드를 확인하고 비밀번호를 바꾼 뒤 그 계정의 로그인 세션을 모두 끝낸다.
	 * 새 비밀번호가 규칙에 맞지 않으면 코드를 확인하기 전에 400(코드를 쓰지 않는다). 코드가 틀리면 400(틀린 횟수가 남는다).
	 */
	public void reset(PasswordResetRequest request, String clientIp) {
		if (!request.newPassword().equals(request.newPasswordConfirm())) {
			throw new BusinessException(HttpStatus.BAD_REQUEST, PASSWORD_MISMATCH_MESSAGE);
		}
		PasswordPolicy.findViolation(request.newPassword()).ifPresent(message -> {
			throw new BusinessException(HttpStatus.BAD_REQUEST, message);
		});
		String email = Emails.normalize(request.email());
		codeService.verify(email, EmailCodePurpose.PASSWORD_RESET, request.code()).orThrow();

		String passwordHash = passwordEncoder.encode(request.newPassword());
		transaction.executeWithoutResult(status -> {
			// 코드를 받은 뒤 탈퇴했거나 소셜 계정만 남았으면 코드가 없는 것과 같게 본다
			User user = userRepository.findByEmail(email).filter(User::hasPassword)
					.orElseThrow(() -> new BusinessException(HttpStatus.BAD_REQUEST, EmailCodeCheck.EXPIRED.message()));
			LocalDateTime now = LocalDateTime.now(clock);
			user.changePassword(passwordHash, now);
			// 메일로 받은 코드를 입력했으니 이 이메일의 주인이다
			user.markEmailVerified(now);
			refreshTokenRepository.revokeAllOfUser(user.getId(), now);
		});
		// 비밀번호를 여러 번 틀려 잠긴 이메일도 바로 새 비밀번호로 로그인할 수 있게 푼다(IP 전체 기준은 그대로 둔다)
		loginAttemptLimiter.recordSuccess(email, clientIp);
	}
}
