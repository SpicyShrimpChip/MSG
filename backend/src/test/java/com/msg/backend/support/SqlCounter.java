package com.msg.backend.support;

import java.util.ArrayList;
import java.util.List;
import org.hibernate.resource.jdbc.spi.StatementInspector;

/**
 * Hibernate가 만든 SQL을 모아 조회 수·읽은 칸을 확인한다 (성능 회귀 테스트용). SQL은 바꾸지 않고 그대로 돌려준다.
 * MockMvc 요청은 테스트 스레드에서 돌기 때문에 지금 스레드에서 만든 SQL만 센다
 * (다른 테스트가 남긴 백그라운드 분석 실행의 SQL이 섞이지 않게). JdbcTemplate으로 직접 쓴 SQL은 세지 않는다.
 * IntegrationTest의 공용 설정에 넣어 테스트마다 컨텍스트를 따로 띄우지 않는다.
 */
public class SqlCounter implements StatementInspector {

	private final ThreadLocal<List<String>> recording = new ThreadLocal<>();

	@Override
	public String inspect(String sql) {
		List<String> statements = recording.get();
		if (statements != null) {
			statements.add(sql);
		}
		return sql;
	}

	// action을 실행하는 동안 이 스레드에서 Hibernate가 만든 SQL 목록 (만든 순서대로)
	public List<String> record(ThrowingRunnable action) throws Exception {
		List<String> statements = new ArrayList<>();
		recording.set(statements);
		try {
			action.run();
		} finally {
			recording.remove();
		}
		return statements;
	}

	@FunctionalInterface
	public interface ThrowingRunnable {
		void run() throws Exception;
	}
}
