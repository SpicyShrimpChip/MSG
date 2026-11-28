package com.msg.backend.domain.analysis.application;

import com.msg.backend.domain.analysis.dao.AnalysisRunRepository;
import java.time.Clock;
import java.time.LocalDateTime;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * 분석은 백그라운드에서 돌므로 서버가 중간에 꺼지면(배포·재시작) RUNNING 행이 남는다. 그대로 두면 running-timeout이
 * 지날 때까지 화면은 계속 기다리고 새 분석도 409로 막힌다. 서버가 켜질 때 그 전에 시작한 RUNNING 분석을 FAILED로 바꾼다.
 * 서버가 한 대라는 전제다(여러 대면 다른 서버가 돌리는 분석까지 바꾼다).
 */
@Slf4j
@Component
public class AnalysisRunRecovery {

	private final AnalysisRunRepository runRepository;
	private final Clock clock;
	private final boolean enabled;
	// 이 빈을 만든 시각. 웹 서버가 요청을 받기 전이라 이보다 먼저 시작한 분석은 이전 서버가 돌리던 것이다
	private final LocalDateTime bootedAt;

	AnalysisRunRecovery(AnalysisRunRepository runRepository, Clock clock,
			@Value("${app.analysis.recover-on-startup:true}") boolean enabled) {
		this.runRepository = runRepository;
		this.clock = clock;
		this.enabled = enabled;
		this.bootedAt = LocalDateTime.now(clock);
	}

	@EventListener(ApplicationReadyEvent.class)
	void onReady() {
		if (!enabled) {
			return;
		}
		// 이 이벤트에서 예외가 나면 스프링이 서버를 내린다. 정리하지 못한 행은 running-timeout이 지나면 끝난 것으로 보이므로 로그만 남긴다
		try {
			int recovered = recover(bootedAt);
			if (recovered > 0) {
				log.warn("서버가 켜지기 전에 시작해 끝나지 못한 분석 {}개를 실패로 바꿨다", recovered);
			}
		} catch (RuntimeException e) {
			log.error("서버가 켜질 때 끝나지 못한 분석을 정리하지 못했다", e);
		}
	}

	public int recover(LocalDateTime startedBefore) {
		return runRepository.failRunningCreatedBefore(startedBefore, LocalDateTime.now(clock));
	}
}
