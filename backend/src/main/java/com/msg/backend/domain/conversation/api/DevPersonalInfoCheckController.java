package com.msg.backend.domain.conversation.api;

import com.msg.backend.domain.conversation.application.PersonalInfoDetector;
import com.msg.backend.domain.conversation.dto.PersonalInfoCheckRequest;
import com.msg.backend.domain.conversation.dto.PersonalInfoCheckResponse;
import com.msg.backend.global.common.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 개발 전용: 프론트 개발 화면(/dev/mask)이 가린 글을 서버 개인정보 검사(PersonalInfoDetector)에도 걸리는지 확인한다.
 * app.dev-tools.enabled(DEV_TOOLS_ENABLED)가 true이고 기본 프로필(H2 메모리 DB)일 때만 만들어진다.
 * local(PostgreSQL)·prod 프로필에서는 켜도 만들지 않는다(실제 데이터가 있을 수 있는 서버에 열리지 않게).
 * 로그인한 사용자만 부를 수 있고(SecurityConfig 기본 규칙), 글을 저장하거나 로그에 남기지 않는다.
 */
@Tag(name = "개발 전용")
@RestController
@RequestMapping("/api/dev")
@Profile("default")
@ConditionalOnProperty(name = "app.dev-tools.enabled", havingValue = "true")
@RequiredArgsConstructor
public class DevPersonalInfoCheckController {

	private final PersonalInfoDetector personalInfoDetector;

	@Operation(summary = "개인정보 재검사 (개발 전용)", description = "DEV_TOOLS_ENABLED=true로 띄운 개발 서버에만 있다. "
			+ "글을 저장하지 않고 걸린 규칙 이름만 돌려준다.")
	@PostMapping("/personal-info-check")
	public ApiResponse<PersonalInfoCheckResponse> check(@Valid @RequestBody PersonalInfoCheckRequest request) {
		String text = request.text();
		return ApiResponse.success(new PersonalInfoCheckResponse(personalInfoDetector.containsPersonalInfo(text),
				personalInfoDetector.containsPersonalInfoExceptIp(text), personalInfoDetector.detectedKinds(text)));
	}
}
