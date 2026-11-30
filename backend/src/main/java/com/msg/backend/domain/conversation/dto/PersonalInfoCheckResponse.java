package com.msg.backend.domain.conversation.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;

// 개발 전용 개인정보 재검사 결과. 찾은 글자는 싣지 않는다
public record PersonalInfoCheckResponse(
		@Schema(description = "대화 가져오기에서 거절될 글인지 (PersonalInfoDetector.containsPersonalInfo)") boolean blockedOnImport,
		@Schema(description = "퀴즈 답·시험 범위처럼 IP는 공인 주소만 막는 검사에서 거절될 글인지") boolean blockedAsLearningText,
		@Schema(description = "걸린 규칙: secret, email, rrn, card, phone, account, ip") List<String> kinds) {
}
