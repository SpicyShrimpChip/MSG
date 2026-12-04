package com.msg.backend.domain.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record LoginRequest(
		@NotBlank(message = "이메일을 입력해 주세요.")
		@Size(max = 254, message = "이메일 또는 비밀번호를 확인해 주세요.")
		String email,

		@NotBlank(message = "비밀번호를 입력해 주세요.")
		@Size(max = 128, message = "이메일 또는 비밀번호를 확인해 주세요.")
		String password,

		// 이메일을 확인하지 않은 계정의 로그인 확인 코드 (LoginResponse.emailVerificationRequired가 true였을 때만)
		@Size(max = 20, message = "인증 코드가 맞지 않아요. 메일의 6자리 코드를 다시 확인해 주세요.")
		String emailCode) {
}
