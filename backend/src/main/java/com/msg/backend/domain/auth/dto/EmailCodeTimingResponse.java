package com.msg.backend.domain.auth.dto;

import com.msg.backend.domain.auth.application.EmailCodeTiming;
import io.swagger.v3.oas.annotations.media.Schema;

public record EmailCodeTimingResponse(
		@Schema(description = "코드를 쓸 수 있는 남은 초") long expiresInSeconds,
		@Schema(description = "코드를 다시 받을 수 있을 때까지 남은 초. 0이면 바로 다시 받을 수 있다") long resendAfterSeconds) {

	public static EmailCodeTimingResponse from(EmailCodeTiming timing) {
		return timing == null ? null : new EmailCodeTimingResponse(timing.expiresInSeconds(), timing.resendAfterSeconds());
	}
}
