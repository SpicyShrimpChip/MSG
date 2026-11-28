package com.msg.backend.domain.usagestats.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** 화면이 알려 주는 요청 실패 하나. 사용자·본문·쿼리 문자열은 받지 않는다 */
public record ClientFailureRequest(
		@NotBlank @Pattern(regexp = "GET|POST|PUT|PATCH|DELETE") String method,
		@Schema(description = "실패한 API 경로 (쿼리 문자열 없이). 숫자 id는 서버가 {id}로 바꿔 저장한다",
				example = "/api/analysis/courses/12/runs")
		@NotBlank @Size(max = 150) @Pattern(regexp = "/api/[A-Za-z0-9/_.{}-]*") String path,
		@Schema(description = "응답 상태 코드. 응답이 없으면 0") @NotNull @Min(0) @Max(599) Integer status,
		@Schema(allowableValues = {"TIMEOUT", "NETWORK", "SERVER"})
		@NotBlank @Pattern(regexp = "TIMEOUT|NETWORK|SERVER") String kind,
		@Schema(description = "요청을 보낸 뒤 실패를 알기까지 걸린 시간") @NotNull @Min(0) @Max(600_000) Long elapsedMs,
		@Schema(description = "휴대폰에서 났는지") @NotNull Boolean mobile) {
}
