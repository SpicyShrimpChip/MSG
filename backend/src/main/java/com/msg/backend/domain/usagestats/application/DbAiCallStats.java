package com.msg.backend.domain.usagestats.application;

import com.msg.backend.domain.usagestats.dao.AiCallStatRepository;
import com.msg.backend.domain.usagestats.entity.AiCallStat;
import com.msg.backend.global.llm.AiCallStats;
import com.msg.backend.global.llm.LlmClient;
import com.msg.backend.global.llm.LlmResponse;
import com.msg.backend.global.llm.ModelInvoker;
import java.time.Clock;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

// AI 호출 통계를 DB에 남긴다. 모델 스레드에서 불리고, 저장소 save가 자기 트랜잭션으로 저장한다
@Component
@RequiredArgsConstructor
public class DbAiCallStats implements AiCallStats {

	private final AiCallStatRepository repository;
	private final Clock clock;

	@Override
	public void record(String feature, LlmClient client, ModelInvoker.Outcome outcome) {
		LlmResponse response = outcome.response();
		repository.save(AiCallStat.of(feature == null ? "OTHER" : feature, client.provider().name(), client.model(),
				response != null ? "SUCCEEDED" : "FAILED",
				outcome.errorCode() == null ? null : outcome.errorCode().name(), outcome.attempts(),
				outcome.latencyMs(), response == null ? null : response.inputTokens(),
				response == null ? null : response.outputTokens(),
				LocalDateTime.now(clock).truncatedTo(ChronoUnit.MICROS)));
	}
}
