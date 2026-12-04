package com.msg.backend.domain.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * 비밀번호 재설정 (frontend/src/types/auth.ts의 PasswordResetInput과 같은 모양).
 * 새 비밀번호 규칙은 PasswordResetService에서 PasswordPolicy로 따로 검사한다.
 */
public record PasswordResetRequest(
		@NotBlank(message = "이메일을 입력해 주세요.")
		@Size(max = 254, message = "이메일이 너무 길어요.")
		String email,

		@NotBlank(message = "인증 코드를 입력해 주세요.")
		@Size(max = 20, message = "인증 코드가 맞지 않아요. 메일의 6자리 코드를 다시 확인해 주세요.")
		String code,

		@NotBlank(message = "새 비밀번호를 입력해 주세요.")
		String newPassword,

		@NotBlank(message = "새 비밀번호 확인을 입력해 주세요.")
		String newPasswordConfirm) {
}
