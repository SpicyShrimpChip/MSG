package com.msg.backend.domain.user.dto;

import io.swagger.v3.oas.annotations.media.ArraySchema;
import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;

// 마이페이지 "로그인 방법"에 보여 줄 것. frontend/src/types/auth.ts의 LoginMethods와 같은 모양. 제공사 회원번호는 넣지 않는다
public record LoginMethodsResponse(
		@Schema(description = "이메일·비밀번호로 로그인할 수 있는지. false면 소셜로만 가입한 계정") boolean hasPassword,
		@ArraySchema(schema = @Schema(allowableValues = {"kakao", "google"}),
				arraySchema = @Schema(description = "연결된 소셜 로그인(카카오, 구글 순). 없으면 []"))
		List<String> linkedProviders) {
}
