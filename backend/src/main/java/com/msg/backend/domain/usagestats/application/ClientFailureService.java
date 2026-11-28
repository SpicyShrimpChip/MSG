package com.msg.backend.domain.usagestats.application;

import com.msg.backend.domain.usagestats.dao.ClientRequestFailureRepository;
import com.msg.backend.domain.usagestats.dto.ClientFailureRequest;
import com.msg.backend.domain.usagestats.entity.ClientRequestFailure;
import java.time.Clock;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/**
 * 화면이 알려 준 요청 실패(시간 초과·네트워크·서버 5xx)를 익명으로 남긴다. 서버 기록에 안 남는 실패(브라우저가 기다리다 포기,
 * 프록시 504, 연결 끊김)를 보려는 것이다. 경로의 숫자·긴 id 조각은 {id}로 바꿔 누구의 자료인지 알 수 없게 한다.
 */
@Service
@RequiredArgsConstructor
public class ClientFailureService {

	/** 24시간 동안 남기는 최대 줄 수. 넘으면 받기만 하고 버린다(보내는 쪽을 막지 않고 표가 커지지 않게 하는 대략의 상한) */
	public static final int DAILY_LIMIT = 500;

	private static final Pattern ID_SEGMENT = Pattern.compile("/(\\d+|[0-9a-fA-F-]{16,})(?=/|$)");

	private final ClientRequestFailureRepository repository;
	private final Clock clock;

	public void record(ClientFailureRequest request) {
		LocalDateTime now = LocalDateTime.now(clock).truncatedTo(ChronoUnit.MICROS);
		if (repository.countByCreatedAtAfter(now.minusHours(24)) >= DAILY_LIMIT) {
			return;
		}
		repository.save(ClientRequestFailure.of(request.method(), normalize(request.path()), request.status(),
				request.kind(), request.elapsedMs(), request.mobile(), now));
	}

	static String normalize(String path) {
		return ID_SEGMENT.matcher(path).replaceAll("/{id}");
	}
}
