package com.msg.backend.domain.analysis.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.LocalDateTime;

/**
 * 분석 시작 응답. 모델은 서버가 백그라운드에서 부르고, 결과는 runs/latest(진행 중이면 lastAttempt running)나
 * runs/{runId}로 다시 읽는다.
 */
public record AnalysisRunStartResponse(
		Long runId,
		@Schema(allowableValues = {"running"}, description = "시작 응답은 항상 running") String status,
		LocalDateTime startedAt) {
}
