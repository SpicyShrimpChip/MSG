package com.msg.backend.domain.auth.dto;

import com.msg.backend.domain.auth.application.AuthService.LoginResult;
import com.msg.backend.domain.user.dto.UserResponse;
import io.swagger.v3.oas.annotations.media.Schema;

// Refresh Token은 본문에 넣지 않고 HttpOnly 쿠키로만 보낸다
public record LoginResponse(
		@Schema(description = "Access Token. emailVerificationRequired면 null") String accessToken,
		@Schema(description = "내 정보. emailVerificationRequired면 null") UserResponse user,
		@Schema(description = "비밀번호는 맞지만 가입한 이메일을 아직 확인하지 않아 로그인하지 않았다. "
				+ "서버가 가입한 이메일로 코드를 보냈으니 같은 이메일·비밀번호와 emailCode로 다시 로그인한다")
		boolean emailVerificationRequired,
		@Schema(description = "emailVerificationRequired일 때만: 보낸 코드의 남은 시간. 아니면 null") EmailCodeTimingResponse emailCode) {

	public static LoginResponse from(LoginResult result) {
		return new LoginResponse(result.accessToken(), result.user(), result.emailVerificationRequired(),
				EmailCodeTimingResponse.from(result.emailCode()));
	}
}
