package com.msg.backend.domain.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** 비밀번호 재설정 인증 코드 요청 (frontend/src/types/auth.ts의 PasswordResetCodeInput과 같은 모양) */
public record PasswordResetCodeRequest(
		@NotBlank(message = "이메일을 입력해 주세요.")
		@Size(max = 254, message = "이메일이 너무 길어요.")
		@Email(regexp = "^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$", message = "이메일 형식을 확인해 주세요. (예: name@example.com)")
		String email) {
}
