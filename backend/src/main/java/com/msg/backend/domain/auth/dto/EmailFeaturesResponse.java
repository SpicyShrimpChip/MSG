package com.msg.backend.domain.auth.dto;

import io.swagger.v3.oas.annotations.media.Schema;

/** 이메일 인증 기능 상태 (frontend/src/types/auth.ts의 EmailFeatures와 같은 모양) */
public record EmailFeaturesResponse(
		@Schema(description = "이메일 가입에 인증 코드가 필요한지. true면 가입 전에 /api/auth/signup/code로 코드를 받아 emailCode로 보낸다")
		boolean signupVerification,
		@Schema(description = "비밀번호 재설정 메일을 보낼 수 있는지")
		boolean passwordReset) {
}
