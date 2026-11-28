package com.msg.backend.domain.analysis.application;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.task.SyncTaskExecutor;
import org.springframework.core.task.TaskExecutor;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

/**
 * 분석 실행(모델 호출·결과 저장)을 돌리는 스레드 묶음. 분석하기 요청은 이곳에 넘기고 바로 응답한다.
 * 한 실행은 모델 응답을 기다리는 동안 스레드 하나를 쓰고, 모델 호출 자체는 ModelInvoker의 분석 묶음에서 돈다.
 * 자리(run-threads)와 대기열(run-queue)이 모두 차면 새 분석을 거절한다(503).
 * 서버가 꺼질 때 돌던 실행은 기다리지 않는다: 다음에 켜질 때 AnalysisRunRecovery가 끝나지 못한 것으로 바꾼다.
 */
@Configuration
class AnalysisRunExecutorConfig {

	// 분석 전용이라 기본 후보에서 뺀다. 빼지 않으면 스프링 기본 실행기(applicationTaskExecutor)가 만들어지지 않고,
	// 나중에 @Async 같은 일이 이 실행기를 가져다 써 분석 자리를 차지한다. 쓰는 곳은 @Qualifier("analysisRunExecutor")로 받는다
	@Bean(defaultCandidate = false)
	TaskExecutor analysisRunExecutor(@Value("${app.analysis.background:true}") boolean background,
			@Value("${app.analysis.run-threads:2}") int threads, @Value("${app.analysis.run-queue:20}") int queue) {
		// 테스트는 같은 스레드에서 돌려 시작 응답 때 이미 끝나 있게 한다(TestLlm)
		if (!background) {
			return new SyncTaskExecutor();
		}
		ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
		executor.setThreadNamePrefix("analysis-run-");
		executor.setCorePoolSize(threads);
		executor.setMaxPoolSize(threads);
		executor.setQueueCapacity(queue);
		executor.setWaitForTasksToCompleteOnShutdown(false);
		executor.initialize();
		return executor;
	}
}
