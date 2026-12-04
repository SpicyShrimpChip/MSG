package com.msg.backend.domain.auth.application;

import com.msg.backend.domain.auth.application.RefreshTokenService.IssuedToken;
import com.msg.backend.domain.auth.dto.LoginRequest;
import com.msg.backend.domain.auth.entity.EmailCodePurpose;
import com.msg.backend.domain.auth.dto.SignupRequest;
import com.msg.backend.domain.user.dao.UserRepository;
import com.msg.backend.domain.user.application.LearningProfileValidator;
import com.msg.backend.domain.user.application.RejoinRestriction;
import com.msg.backend.domain.user.dto.UserResponse;
import com.msg.backend.domain.user.entity.User;
import com.msg.backend.global.common.Emails;
import com.msg.backend.global.error.BusinessException;
import com.msg.backend.global.security.ApiErrorResponder;
import com.msg.backend.global.security.jwt.JwtTokenProvider;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.Optional;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Slf4j
@Service
public class AuthService {

	static final String DUPLICATE_EMAIL_MESSAGE = "이미 가입된 이메일이에요.";
	static final String PASSWORD_MISMATCH_MESSAGE = "비밀번호가 서로 달라요. 다시 확인해 주세요.";
	// 이메일이 없는지 비밀번호가 틀렸는지 구분하지 않는다 (가입 여부 노출 방지)
	static final String LOGIN_FAILED_MESSAGE = "이메일 또는 비밀번호를 확인해 주세요.";
	static final String ALREADY_VERIFIED_MESSAGE = "이미 이메일을 확인한 계정이에요. 다시 로그인해 주세요.";

	private final UserRepository userRepository;
	private final PasswordEncoder passwordEncoder;
	private final RefreshTokenService refreshTokenService;
	private final JwtTokenProvider tokenProvider;
	private final LoginAttemptLimiter loginAttemptLimiter;
	private final LearningProfileValidator profileValidator;
	private final RejoinRestriction rejoinRestriction;
	private final EmailVerificationPolicy verificationPolicy;
	private final EmailCodeService codeService;
	private final EmailCodeMailer mailer;
	private final Clock clock;
	// 없는 이메일로 로그인해도 비밀번호 비교 시간이 비슷하도록 쓰는 해시 (응답 시간으로 가입 여부를 알 수 없게)
	private final String dummyPasswordHash;

	public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder,
			RefreshTokenService refreshTokenService, JwtTokenProvider tokenProvider,
			LoginAttemptLimiter loginAttemptLimiter, LearningProfileValidator profileValidator,
			RejoinRestriction rejoinRestriction, EmailVerificationPolicy verificationPolicy,
			EmailCodeService codeService, EmailCodeMailer mailer, Clock clock) {
		this.userRepository = userRepository;
		this.passwordEncoder = passwordEncoder;
		this.refreshTokenService = refreshTokenService;
		this.tokenProvider = tokenProvider;
		this.loginAttemptLimiter = loginAttemptLimiter;
		this.profileValidator = profileValidator;
		this.rejoinRestriction = rejoinRestriction;
		this.verificationPolicy = verificationPolicy;
		this.codeService = codeService;
		this.mailer = mailer;
		this.clock = clock;
		this.dummyPasswordHash = passwordEncoder.encode("timing-equalizer-password");
	}

	/** 로그인 결과. accessToken이 null이면 이메일 확인 코드를 보냈고 아직 로그인하지 않았다 */
	// emailCode: 로그인하지 않고 이메일 확인 코드를 기다릴 때만 그 코드의 남은 시간
	public record LoginResult(String accessToken, String refreshToken, UserResponse user, EmailCodeTiming emailCode) {

		public LoginResult(String accessToken, String refreshToken, UserResponse user) {
			this(accessToken, refreshToken, user, null);
		}

		static LoginResult emailVerificationPending(EmailCodeTiming emailCode) {
			return new LoginResult(null, null, null, emailCode);
		}

		public boolean emailVerificationRequired() {
			return accessToken == null;
		}
	}

	public record RefreshResult(String accessToken, String refreshToken) {
	}

	/**
	 * 가입 요청을 미리 확인한다: 비밀번호 확인·규칙(400), 이미 가입한 이메일(409), 재가입 제한(409).
	 * 이메일 인증 코드를 쓰기 전에 불러, 고칠 수 있는 입력 오류로 코드를 버리지 않게 한다. signup도 같은 확인을 한다.
	 */
	public void checkSignup(SignupRequest request) {
		String email = normalizeEmail(request.email());
		if (!request.password().equals(request.passwordConfirm())) {
			throw new BusinessException(HttpStatus.BAD_REQUEST, PASSWORD_MISMATCH_MESSAGE);
		}
		PasswordPolicy.findViolation(request.password()).ifPresent(message -> {
			throw new BusinessException(HttpStatus.BAD_REQUEST, message);
		});
		if (userRepository.existsByEmail(email)) {
			throw new BusinessException(HttpStatus.CONFLICT, DUPLICATE_EMAIL_MESSAGE);
		}
		// 탈퇴한 뒤 기간이 지나지 않은 이메일이면 409 (app.rejoin, 키가 없으면 확인하지 않음)
		rejoinRestriction.ensureCanJoin(email);
	}

	/** 가입한다. emailVerified면 이메일 인증 코드를 확인한 가입이라 이메일 확인됨으로 만든다 (SignupEmailVerification.confirm) */
	@Transactional
	public UserResponse signup(SignupRequest request, boolean emailVerified) {
		checkSignup(request);
		String email = normalizeEmail(request.email());

		LearningProfileValidator.Profile profile = profileValidator.validate(request.learningPurpose(),
				request.jobField(), request.jobFieldOther());
		LocalDateTime now = LocalDateTime.now(clock);
		User user = User.signUp(email, passwordEncoder.encode(request.password()), request.name().strip(),
				request.agreedAiAnalysis(), now);
		user.changeLearningProfile(profile.purpose(), profile.jobField(), profile.jobFieldOther(), now);
		user.changeAiQuizConsent(request.agreedAiQuiz(), now);
		if (emailVerified) {
			user.markEmailVerified(now);
		}
		try {
			userRepository.saveAndFlush(user);
		} catch (DataIntegrityViolationException e) {
			// 같은 이메일로 거의 동시에 가입한 경우: DB UNIQUE 제약이 막는다
			throw new BusinessException(HttpStatus.CONFLICT, DUPLICATE_EMAIL_MESSAGE);
		}
		return UserResponse.from(user);
	}

	/**
	 * 비밀번호로 로그인한다. 가입한 이메일을 아직 확인하지 않은 계정이고 로그인 확인이 켜져 있으면(app.email-verification.login)
	 * 코드가 없으면 가입한 이메일로 코드를 보내고 로그인하지 않은 결과를, 코드가 있으면 확인한 뒤 로그인한다(틀리면 400).
	 * 트랜잭션 밖에서 부른다(메일 서버를 부르고, 코드 확인은 따로 커밋한다).
	 */
	public LoginResult login(LoginRequest request, String clientIp) {
		User user = authenticate(request, clientIp);
		if (user.isEmailVerified() || !verificationPolicy.loginRequired()) {
			return startSession(user);
		}
		String email = user.getEmail();
		if (!StringUtils.hasText(request.emailCode())) {
			return sendLoginCode(user, true)
					? LoginResult.emailVerificationPending(codeService.timingOf(email, EmailCodePurpose.LOGIN))
					: startSession(user);
		}
		codeService.verify(email, EmailCodePurpose.LOGIN, request.emailCode()).orThrow();
		userRepository.markEmailVerified(user.getId(), LocalDateTime.now(clock));
		return startSession(user);
	}

	/** 카카오·구글 연결처럼 제공사가 이 이메일을 확인한 경우: 비밀번호만 확인하고 이메일 확인 코드는 받지 않는다 */
	public LoginResult loginWithProvenEmail(LoginRequest request, String clientIp) {
		return startSession(authenticate(request, clientIp));
	}

	/**
	 * 로그인 확인 코드를 다시 보낸다. 비밀번호를 로그인과 같이 확인하고(틀리면 401·429), 다시 보내기 간격·발송 수에 걸리면 429.
	 * 이미 확인한 계정이거나 확인이 꺼져 있으면 400
	 */
	public EmailCodeTiming resendLoginCode(LoginRequest request, String clientIp) {
		User user = authenticate(request, clientIp);
		if (user.isEmailVerified() || !verificationPolicy.loginRequired()) {
			throw new BusinessException(HttpStatus.BAD_REQUEST, ALREADY_VERIFIED_MESSAGE);
		}
		sendLoginCode(user, false);
		return codeService.freshTiming();
	}

	/**
	 * 가입한 이메일로 로그인 확인 코드를 보낸다. 보냈거나 이미 보낸 코드가 있으면 true.
	 * 처음 로그인(firstAttempt)에서 다시 보내기 간격·발송 수에 걸리면 이미 보낸 코드를 쓰게 하고(true),
	 * 메일 서버가 실패하면 확인 없이 로그인시킨다(false, 메일 장애로 기존 회원이 로그인하지 못하는 것을 막는다. 다음 로그인에 다시 묻는다)
	 */
	private boolean sendLoginCode(User user, boolean firstAttempt) {
		try {
			mailer.sendCode(user.getEmail(), EmailCodePurpose.LOGIN);
			return true;
		} catch (BusinessException e) {
			if (!firstAttempt) {
				throw e;
			}
			if (e.getStatus() == HttpStatus.TOO_MANY_REQUESTS) {
				return true;
			}
			log.warn("로그인 확인 메일을 보내지 못해 확인 없이 로그인한다: userId={}, status={}", user.getId(), e.getStatus());
			return false;
		}
	}

	// 비밀번호를 확인한다. 틀리면 401(시도 제한에 센다), 막혔으면 429
	private User authenticate(LoginRequest request, String clientIp) {
		String email = normalizeEmail(request.email());
		loginAttemptLimiter.checkAllowed(email, clientIp);

		Optional<User> found = userRepository.findByEmail(email);
		if (found.isEmpty()) {
			// 결과는 버리고 비교 시간만 맞춘다
			passwordMatches(request.password(), dummyPasswordHash);
			throw loginFailed(email, clientIp);
		}
		User user = found.get();
		if (!user.hasPassword()) {
			// 카카오로만 가입한 계정: 없는 계정과 같은 시간·같은 문구로 실패한다(가입 방식을 드러내지 않는다)
			passwordMatches(request.password(), dummyPasswordHash);
			throw loginFailed(email, clientIp);
		}
		if (!passwordMatches(request.password(), user.getPasswordHash())) {
			throw loginFailed(email, clientIp);
		}
		loginAttemptLimiter.recordSuccess(email, clientIp);
		return user;
	}

	private LoginResult startSession(User user) {
		IssuedToken refreshToken = refreshTokenService.startSession(user.getId());
		String accessToken = tokenProvider.createAccessToken(user.getId(), refreshToken.sessionId());
		return new LoginResult(accessToken, refreshToken.rawToken(), UserResponse.from(user));
	}

	public RefreshResult refresh(String rawRefreshToken) {
		if (!StringUtils.hasText(rawRefreshToken)) {
			throw unauthorized();
		}
		return refreshTokenService.rotate(rawRefreshToken)
				.map(issued -> new RefreshResult(
						tokenProvider.createAccessToken(issued.userId(), issued.sessionId()), issued.rawToken()))
				.orElseThrow(AuthService::unauthorized);
	}

	public void logout(String rawRefreshToken) {
		if (StringUtils.hasText(rawRefreshToken)) {
			refreshTokenService.revokeSession(rawRefreshToken);
		}
	}

	private BusinessException loginFailed(String email, String clientIp) {
		loginAttemptLimiter.recordFailure(email, clientIp);
		return new BusinessException(HttpStatus.UNAUTHORIZED, LOGIN_FAILED_MESSAGE);
	}

	private boolean passwordMatches(String rawPassword, String passwordHash) {
		// BCrypt는 72바이트를 넘는 비밀번호를 비교하지 못한다. 가입 때 막으므로 그런 비밀번호로 만든 계정은 없다
		if (PasswordPolicy.exceedsMaxBytes(rawPassword)) {
			return false;
		}
		return passwordEncoder.matches(rawPassword, passwordHash);
	}

	private static String normalizeEmail(String email) {
		return Emails.normalize(email);
	}

	private static BusinessException unauthorized() {
		return new BusinessException(HttpStatus.UNAUTHORIZED, ApiErrorResponder.UNAUTHORIZED_MESSAGE);
	}
}
