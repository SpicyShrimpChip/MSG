package com.msg.backend.domain.conversation.dao;

// 대화의 id와 제목만 (분석 근거에 대화 제목을 붙일 때)
public record ConversationTitle(Long id, String title) {
}
