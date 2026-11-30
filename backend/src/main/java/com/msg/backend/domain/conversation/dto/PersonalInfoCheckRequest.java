package com.msg.backend.domain.conversation.dto;

import com.msg.backend.domain.conversation.entity.ConversationMessage;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

// 개발 전용 개인정보 재검사 요청 (DEV_TOOLS_ENABLED=true일 때만 있는 API)
public record PersonalInfoCheckRequest(
		@NotNull(message = "검사할 글을 넣어 주세요.")
		@Size(max = ConversationMessage.CONTENT_MAX_LENGTH, message = "글은 20,000자까지 검사할 수 있어요.")
		String text) {
}
