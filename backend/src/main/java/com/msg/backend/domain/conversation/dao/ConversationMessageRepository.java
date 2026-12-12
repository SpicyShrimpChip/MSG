package com.msg.backend.domain.conversation.dao;

import com.msg.backend.domain.conversation.entity.ConversationMessage;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ConversationMessageRepository extends JpaRepository<ConversationMessage, Long> {

	// 여러 대화의 메시지를 대화 안의 순서대로
	List<ConversationMessage> findAllByConversationIdInOrderByConversationIdAscPartIndexAscSeqAsc(
			Collection<Long> conversationIds);

	// 분석 근거로 보여 줄 메시지: 본문 전체(최대 2만 자) 대신 앞 MessageHead.HEAD_LENGTH자만 읽는다. ids가 비면 부르지 않는다
	@Query("select new com.msg.backend.domain.conversation.dao.MessageHead(m.id, m.conversationId, m.role,"
			+ " substring(m.content, 1, " + MessageHead.HEAD_LENGTH + ")) from ConversationMessage m where m.id in :ids")
	List<MessageHead> findHeadsByIdIn(Collection<Long> ids);
}
