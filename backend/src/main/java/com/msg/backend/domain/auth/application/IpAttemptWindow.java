package com.msg.backend.domain.auth.application;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicReference;

/**
 * IP별로 기간(window) 안의 시도 수를 센다. 가입 시도(SignupAttemptLimiter)와 인증 코드 요청(EmailCodeRequestLimiter)이 같이 쓴다.
 * 운영은 서버 한 대라 메모리에 둔다. 서버를 여러 대로 늘리면 공용 저장소가 필요하다.
 */
final class IpAttemptWindow {

	// 오래된 기록을 정리하기 시작하는 개수
	private static final int CLEANUP_THRESHOLD = 10_000;

	private final Map<String, List<Instant>> attempts = new ConcurrentHashMap<>();
	private final int maxPerIp;
	private final Duration window;
	private final Clock clock;

	IpAttemptWindow(int maxPerIp, Duration window, Clock clock) {
		this.maxPerIp = maxPerIp;
		this.window = window;
		this.clock = clock;
	}

	/**
	 * 시도 한 번을 센다. 이 IP가 기간 안에 이미 상한만큼 시도했으면 세지 않고, 다시 할 수 있을 때까지 남은 분(1 이상)을 돌려준다.
	 * 할 수 있으면 0. 상한이 0 이하면 세지 않는다
	 */
	long acquire(String ip) {
		if (maxPerIp <= 0) {
			return 0;
		}
		Instant now = clock.instant();
		AtomicReference<Duration> wait = new AtomicReference<>(Duration.ZERO);
		attempts.compute(ip, (key, current) -> {
			List<Instant> recent = new ArrayList<>();
			if (current != null) {
				current.stream().filter(time -> isWithinWindow(time, now)).forEach(recent::add);
			}
			if (recent.size() >= maxPerIp) {
				// 가장 오래된 시도가 기간 밖으로 나가면 다시 할 수 있다
				wait.set(Duration.between(now, recent.get(0).plus(window)));
				return List.copyOf(recent);
			}
			recent.add(now);
			return List.copyOf(recent);
		});
		if (attempts.size() > CLEANUP_THRESHOLD) {
			attempts.entrySet().removeIf(entry -> entry.getValue().stream().noneMatch(t -> isWithinWindow(t, now)));
		}
		if (wait.get().isZero() || wait.get().isNegative()) {
			return 0;
		}
		return Math.max(1, (wait.get().toSeconds() + 59) / 60);
	}

	private boolean isWithinWindow(Instant time, Instant now) {
		return time.isAfter(now.minus(window));
	}
}
