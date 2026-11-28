package com.msg.backend.domain.usagestats.application;

import com.msg.backend.domain.usagestats.dao.AiCallStatRepository;
import com.msg.backend.domain.usagestats.dao.ClientRequestFailureRepository;
import java.time.Clock;
import java.time.LocalDateTime;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

// 보관 기간(app.usage-stats.keep-days)이 지난 익명 사용 통계를 지운다
@Slf4j
@Component
public class UsageStatsCleanup {

	private final AiCallStatRepository aiCallStats;
	private final ClientRequestFailureRepository clientFailures;
	private final Clock clock;
	private final int keepDays;

	UsageStatsCleanup(AiCallStatRepository aiCallStats, ClientRequestFailureRepository clientFailures, Clock clock,
			@Value("${app.usage-stats.keep-days:90}") int keepDays) {
		this.aiCallStats = aiCallStats;
		this.clientFailures = clientFailures;
		this.clock = clock;
		this.keepDays = keepDays;
	}

	@Scheduled(fixedDelayString = "${app.usage-stats.cleanup-interval:6h}",
			initialDelayString = "${app.usage-stats.cleanup-interval:6h}")
	public void purgeOld() {
		LocalDateTime before = LocalDateTime.now(clock).minusDays(keepDays);
		int deleted = aiCallStats.deleteOlderThan(before) + clientFailures.deleteOlderThan(before);
		if (deleted > 0) {
			log.info("보관 기간이 지난 익명 사용 통계 {}줄을 지웠다", deleted);
		}
	}
}
