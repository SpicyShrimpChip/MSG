package com.msg.backend.domain.analysis.application;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.msg.backend.domain.analysis.dao.AnalysisRunRepository;
import java.time.Clock;
import org.junit.jupiter.api.Test;

class AnalysisRunRecoveryTest {

	// 켜질 때 이벤트에서 예외가 나면 스프링이 서버를 내린다. 남은 행은 running-timeout이 지나면 끝난 것으로 보이므로 서버를 살린다
	@Test
	void 켜질_때_정리에_실패해도_서버를_멈추지_않는다() {
		AnalysisRunRepository repository = mock(AnalysisRunRepository.class);
		when(repository.failRunningCreatedBefore(any(), any())).thenThrow(new IllegalStateException("DB 오류"));
		AnalysisRunRecovery recovery = new AnalysisRunRecovery(repository, Clock.systemUTC(), true);

		assertThatCode(recovery::onReady).doesNotThrowAnyException();
	}
}
