package com.msg.backend.domain.analysis.dao;

import com.msg.backend.domain.analysis.entity.ModelResultStatus;
import com.msg.backend.global.llm.LlmProvider;

/**
 * 분석 결과 화면에 쓰는 모델 결과 칸만 읽은 것. 모델 답변 원본(raw_output, 최대 6만 자)은 화면에 쓰지 않아 읽지 않는다
 * (runs/latest는 화면이 3초마다 부른다).
 */
public record ModelResultSummary(Long id, LlmProvider provider, String model, ModelResultStatus status,
		String errorCode, int droppedEvidenceCount) {
}
