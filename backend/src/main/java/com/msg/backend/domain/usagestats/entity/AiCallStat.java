package com.msg.backend.domain.usagestats.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

// AI 호출 한 번의 익명 통계 (V6 ai_call_stat). 사용자와 연결하지 않는다
@Entity
@Table(name = "ai_call_stat")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class AiCallStat {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false, length = 30)
	private String feature;

	@Column(nullable = false, length = 20)
	private String provider;

	@Column(length = 100)
	private String model;

	@Column(nullable = false, length = 20)
	private String outcome;

	@Column(length = 40)
	private String errorCode;

	@Column(nullable = false)
	private int attempts;

	@Column(nullable = false)
	private long latencyMs;

	private Integer inputTokens;

	private Integer outputTokens;

	@Column(nullable = false)
	private LocalDateTime createdAt;

	public static AiCallStat of(String feature, String provider, String model, String outcome, String errorCode,
			int attempts, long latencyMs, Integer inputTokens, Integer outputTokens, LocalDateTime createdAt) {
		AiCallStat stat = new AiCallStat();
		stat.feature = feature;
		stat.provider = provider;
		stat.model = model;
		stat.outcome = outcome;
		stat.errorCode = errorCode;
		stat.attempts = attempts;
		stat.latencyMs = latencyMs;
		stat.inputTokens = inputTokens;
		stat.outputTokens = outputTokens;
		stat.createdAt = createdAt;
		return stat;
	}
}
