package com.msg.backend.domain.conversation.dao;

import com.msg.backend.domain.conversation.entity.MessageRole;

/**
 * 메시지 본문의 앞부분만 읽은 것 (분석 근거 발췌용). head는 본문 앞 HEAD_LENGTH자이고, 본문이 그보다 길면 정확히
 * 그 길이까지만 온다. 발췌(EvidenceExcerpt)는 "400자보다 긴가"와 앞 400자만 보므로 401자면 본문 전체와 결과가 같다.
 * DB마다 글자 세는 단위가 달라도(H2는 UTF-16 단위, PostgreSQL은 문자) 앞부분이고 401 단위 이상이라 결과가 같다.
 */
public record MessageHead(Long id, Long conversationId, MessageRole role, String head) {

	// 조회 쿼리(ConversationMessageRepository.findHeadsByIdIn)가 읽는 길이. EvidenceExcerpt.HEAD_LENGTH보다 커야 한다
	public static final int HEAD_LENGTH = 401;
}
