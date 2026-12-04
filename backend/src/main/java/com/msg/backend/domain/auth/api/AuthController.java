package com.msg.backend.domain.auth.api;

import com.msg.backend.domain.auth.application.AuthService;
import com.msg.backend.domain.auth.application.AuthService.LoginResult;
import com.msg.backend.domain.auth.application.AuthService.RefreshResult;
import com.msg.backend.domain.auth.application.EmailCodeRequestLimiter;
import com.msg.backend.domain.auth.application.EmailCodeTiming;
import com.msg.backend.domain.auth.application.EmailVerificationPolicy;
import com.msg.backend.domain.auth.application.PasswordResetService;
import com.msg.backend.domain.auth.application.SignupAttemptLimiter;
import com.msg.backend.domain.auth.application.SignupBotCheck;
import com.msg.backend.domain.auth.application.SignupEmailVerification;
import com.msg.backend.domain.auth.dto.AccessTokenResponse;
import com.msg.backend.domain.auth.dto.EmailCodeTimingResponse;
import com.msg.backend.domain.auth.dto.EmailFeaturesResponse;
import com.msg.backend.domain.auth.dto.LoginRequest;
import com.msg.backend.domain.auth.dto.LoginResponse;
import com.msg.backend.domain.auth.dto.PasswordResetCodeRequest;
import com.msg.backend.domain.auth.dto.PasswordResetRequest;
import com.msg.backend.domain.auth.dto.SignupCodeRequest;
import com.msg.backend.domain.auth.dto.SignupRequest;
import com.msg.backend.domain.user.dto.UserResponse;
import com.msg.backend.global.common.ApiResponse;
import com.msg.backend.global.error.BusinessException;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "인증")
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

	// 쿠키를 쓰는 요청(로그인·갱신·로그아웃)은 이 헤더가 있어야 받는다.
	// 다른 사이트의 폼 전송은 이 헤더를 붙일 수 없고, 스크립트로 붙이면 CORS 사전 요청에서 막힌다 (CSRF 방어)
	static final String REQUESTED_WITH = "X-Requested-With";
	private static final String REQUESTED_WITH_VALUE = "XMLHttpRequest";

	private final AuthService authService;
	private final SignupBotCheck signupBotCheck;
	private final SignupAttemptLimiter signupAttemptLimiter;
	private final RefreshTokenCookies refreshTokenCookies;
	private final PasswordResetService passwordResetService;
	private final EmailCodeRequestLimiter emailCodeRequestLimiter;
	private final EmailVerificationPolicy emailVerificationPolicy;
	private final SignupEmailVerification signupEmailVerification;

	@Operation(summary = "이메일 인증 기능 상태", description = "가입 인증 코드가 필요한지, 비밀번호 재설정 메일을 보낼 수 있는지. "
			+ "서버 스위치(app.email-verification)와 메일 설정에 따라 바뀐다.")
	@GetMapping("/email-features")
	public ApiResponse<EmailFeaturesResponse> emailFeatures() {
		return ApiResponse.success(new EmailFeaturesResponse(emailVerificationPolicy.signupRequired(),
				emailVerificationPolicy.passwordResetAvailable()));
	}

	@Operation(summary = "회원가입 인증 코드 받기", description = "가입할 이메일로 6자리 코드(10분, 한 번만)를 보낸다. "
			+ "이메일 인증이 꺼져 있으면 400, 이미 가입한 이메일·탈퇴 뒤 재가입 제한이면 409. 같은 이메일은 60초 간격·24시간 5통, "
			+ "같은 IP에서 요청이 너무 많으면 429. 메일을 보내지 못하면 503. "
			+ "성공하면 data에 코드의 남은 시간(expiresInSeconds)과 다시 받을 수 있을 때까지 남은 시간(resendAfterSeconds)을 준다.")
	@PostMapping("/signup/code")
	public ApiResponse<EmailCodeTimingResponse> sendSignupCode(@Valid @RequestBody SignupCodeRequest request,
			HttpServletRequest httpRequest) {
		emailCodeRequestLimiter.acquire(httpRequest.getRemoteAddr());
		EmailCodeTiming timing = signupEmailVerification.sendCode(request.email());
		return ApiResponse.success("인증 코드를 보냈어요. 메일함을 확인해 주세요.", EmailCodeTimingResponse.from(timing));
	}

	@Operation(summary = "회원가입", description = "이메일 중복이면 409. 비밀번호 규칙: 8자 이상, 영문·숫자·특수문자 포함. "
			+ "같은 IP에서 가입 시도가 너무 많으면 429. 이메일 인증이 켜져 있으면(GET /api/auth/email-features) "
			+ "emailCode에 받은 코드를 보내야 하고, 틀리거나 만료됐으면 400.")
	@PostMapping("/signup")
	@ResponseStatus(HttpStatus.CREATED)
	public ApiResponse<UserResponse> signup(@Valid @RequestBody SignupRequest request, HttpServletRequest httpRequest) {
		signupAttemptLimiter.acquire(httpRequest.getRemoteAddr());
		// 외부 확인은 DB 트랜잭션 밖에서 먼저 한다
		signupBotCheck.verify(request.turnstileToken());
		// 고칠 수 있는 입력 오류는 코드를 쓰기 전에 막고, 코드 확인은 따로 커밋한다(틀린 횟수가 남게)
		authService.checkSignup(request);
		boolean emailVerified = signupEmailVerification.confirm(request.email(), request.emailCode());
		return ApiResponse.success(authService.signup(request, emailVerified));
	}

	@Operation(summary = "로그인", description = "Access Token은 본문으로, Refresh Token은 HttpOnly 쿠키로 준다. "
			+ "실패가 반복되면 429. 가입한 이메일을 아직 확인하지 않은 계정이고 서버에서 로그인 확인을 켰으면(LOGIN_EMAIL_VERIFICATION) "
			+ "비밀번호가 맞아도 로그인하지 않고 emailVerificationRequired: true를 준다(가입한 이메일로 코드를 보낸다). "
			+ "같은 이메일·비밀번호와 emailCode로 다시 보내면 확인 뒤 로그인하고, 다음부터는 묻지 않는다. 코드가 틀리면 400. "
			+ "emailVerificationRequired일 때 emailCode에 보낸 코드의 남은 시간을 준다.")
	@PostMapping("/login")
	public ApiResponse<LoginResponse> login(
			@Parameter(description = "XMLHttpRequest", required = true) @RequestHeader(value = REQUESTED_WITH, required = false) String requestedWith,
			@Valid @RequestBody LoginRequest request,
			HttpServletRequest httpRequest,
			HttpServletResponse httpResponse) {
		requireXmlHttpRequest(requestedWith);
		// 운영은 프록시(Caddy)가 넘긴 접속 IP를 server.forward-headers-strategy(application-prod.yaml)로 읽는다. 프록시가 믿는 범위는 deploy/Caddyfile
		LoginResult result = authService.login(request, httpRequest.getRemoteAddr());
		if (!result.emailVerificationRequired()) {
			refreshTokenCookies.write(httpResponse, result.refreshToken());
		}
		return ApiResponse.success(LoginResponse.from(result));
	}

	@Operation(summary = "로그인 확인 코드 다시 받기", description = "로그인 응답이 emailVerificationRequired였을 때 코드를 다시 보낸다. "
			+ "비밀번호를 로그인과 같이 확인한다(틀리면 401·429). 같은 이메일은 60초 간격·24시간 5통(429), "
			+ "이미 확인한 계정이면 400, 메일을 보내지 못하면 503. 성공하면 data에 코드의 남은 시간을 준다(회원가입 인증 코드와 같은 모양).")
	@PostMapping("/login/code")
	public ApiResponse<EmailCodeTimingResponse> resendLoginCode(
			@Parameter(description = "XMLHttpRequest", required = true) @RequestHeader(value = REQUESTED_WITH, required = false) String requestedWith,
			@Valid @RequestBody LoginRequest request,
			HttpServletRequest httpRequest) {
		requireXmlHttpRequest(requestedWith);
		emailCodeRequestLimiter.acquire(httpRequest.getRemoteAddr());
		EmailCodeTiming timing = authService.resendLoginCode(request, httpRequest.getRemoteAddr());
		return ApiResponse.success("인증 코드를 다시 보냈어요. 메일함을 확인해 주세요.", EmailCodeTimingResponse.from(timing));
	}

	@Operation(summary = "Access Token 갱신", description = "Refresh Token 쿠키를 확인하고 새 Access Token과 새 Refresh Token(쿠키)을 준다. "
			+ "이미 쓴 Refresh Token을 다시 보내면 그 세션 전체가 폐기된다. "
			+ "다만 회전된 지 유예 시간(app.auth.refresh-reuse-grace, 기본 10초) 안이고 세션이 살아 있으면 탭 여러 개의 동시 갱신으로 보고 다시 발급한다.")
	@PostMapping("/refresh")
	public ApiResponse<AccessTokenResponse> refresh(
			@Parameter(description = "XMLHttpRequest", required = true) @RequestHeader(value = REQUESTED_WITH, required = false) String requestedWith,
			HttpServletRequest httpRequest,
			HttpServletResponse httpResponse) {
		requireXmlHttpRequest(requestedWith);
		try {
			RefreshResult result = authService.refresh(refreshTokenCookies.read(httpRequest));
			refreshTokenCookies.write(httpResponse, result.refreshToken());
			return ApiResponse.success(new AccessTokenResponse(result.accessToken()));
		} catch (BusinessException e) {
			// 쓸 수 없는 쿠키는 지워서 다음 요청부터 보내지 않게 한다
			refreshTokenCookies.clear(httpResponse);
			throw e;
		}
	}

	@Operation(summary = "로그아웃", description = "현재 세션의 Refresh Token을 폐기하고 쿠키를 지운다. 같은 세션의 Access Token도 바로 쓸 수 없게 된다.")
	@PostMapping("/logout")
	public ApiResponse<Void> logout(
			@Parameter(description = "XMLHttpRequest", required = true) @RequestHeader(value = REQUESTED_WITH, required = false) String requestedWith,
			HttpServletRequest httpRequest,
			HttpServletResponse httpResponse) {
		requireXmlHttpRequest(requestedWith);
		authService.logout(refreshTokenCookies.read(httpRequest));
		refreshTokenCookies.clear(httpResponse);
		return ApiResponse.success("로그아웃했어요.", null);
	}

	@Operation(summary = "비밀번호 재설정 인증 코드 받기", description = "비밀번호가 있는 계정이면 6자리 코드(10분, 한 번만)를 메일로 보낸다. "
			+ "없는 이메일·소셜로만 가입한 계정도 같은 응답(보내지 않는다). 같은 이메일은 60초 간격·24시간 5통, "
			+ "같은 IP에서 요청이 너무 많으면 429. 메일 기능이 꺼져 있거나 보내지 못하면 503. "
			+ "data에 코드의 남은 시간을 준다(보내지 않은 경우에도 같은 값).")
	@PostMapping("/password-reset/code")
	public ApiResponse<EmailCodeTimingResponse> sendPasswordResetCode(@Valid @RequestBody PasswordResetCodeRequest request,
			HttpServletRequest httpRequest) {
		emailCodeRequestLimiter.acquire(httpRequest.getRemoteAddr());
		EmailCodeTiming timing = passwordResetService.sendCode(request.email());
		return ApiResponse.success(PasswordResetService.CODE_SENT_MESSAGE, EmailCodeTimingResponse.from(timing));
	}

	@Operation(summary = "비밀번호 재설정", description = "메일로 받은 코드를 확인하고 새 비밀번호로 바꾼다. 바꾸면 그 계정의 모든 로그인 세션이 끝난다"
			+ "(로그인은 따로 해야 한다). 새 비밀번호 규칙은 회원가입과 같다. 코드가 틀리거나 만료됐으면 400, "
			+ "같은 코드로 5번 틀리면 맞는 코드도 받지 않는다(새 코드를 받아야 한다).")
	@PostMapping("/password-reset")
	public ApiResponse<Void> resetPassword(@Valid @RequestBody PasswordResetRequest request, HttpServletRequest httpRequest) {
		passwordResetService.reset(request, httpRequest.getRemoteAddr());
		return ApiResponse.success("비밀번호를 바꿨어요. 새 비밀번호로 로그인해 주세요.", null);
	}

	static void requireXmlHttpRequest(String requestedWith) {
		if (!REQUESTED_WITH_VALUE.equals(requestedWith)) {
			throw new BusinessException(HttpStatus.FORBIDDEN, "허용되지 않은 요청이에요. 페이지를 새로고침한 뒤 다시 시도해 주세요.");
		}
	}
}
