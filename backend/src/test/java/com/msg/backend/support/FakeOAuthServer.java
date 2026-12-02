package com.msg.backend.support;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * 소셜 로그인 제공사 서버를 흉내 내는 로컬 서버의 공통 부분(FakeKakaoServer·FakeGoogleServer).
 * 정해진 경로마다 응답하고, 호출 수·마지막 폼·Authorization 헤더를 기록한다.
 * 응답 상태·본문·지연은 테스트에서 바꾸고, 테스트마다 reset()으로 되돌린다.
 */
public abstract class FakeOAuthServer implements AutoCloseable {

	private final HttpServer server;
	private final Map<String, Reply> replies = new ConcurrentHashMap<>();
	private final Map<String, AtomicInteger> calls = new ConcurrentHashMap<>();
	private final Map<String, Map<String, String>> lastForms = new ConcurrentHashMap<>();
	private final Map<String, String> lastAuthorizations = new ConcurrentHashMap<>();
	private final Map<String, Runnable> onRequest = new ConcurrentHashMap<>();

	protected FakeOAuthServer(String threadName, String... paths) {
		try {
			server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
		} catch (IOException e) {
			throw new IllegalStateException(e);
		}
		for (String path : paths) {
			server.createContext(path, this::handle);
		}
		server.setExecutor(Executors.newCachedThreadPool(runnable -> {
			Thread thread = new Thread(runnable, threadName);
			thread.setDaemon(true);
			return thread;
		}));
	}

	// 하위 클래스가 생성 직후 부른다: 기본 응답을 넣고 서버를 켠다
	protected final void startServing() {
		reset();
		server.start();
	}

	public String baseUrl() {
		return "http://127.0.0.1:" + server.getAddress().getPort();
	}

	// 기록을 지우고 기본 응답으로 되돌린다
	public void reset() {
		calls.clear();
		lastForms.clear();
		lastAuthorizations.clear();
		onRequest.clear();
		defaultReplies();
	}

	protected abstract void defaultReplies();

	public void reply(String path, int status, String body) {
		replies.put(path, new Reply(status, body, Duration.ZERO));
	}

	public void delay(String path, Duration delay) {
		Reply reply = replies.get(path);
		replies.put(path, new Reply(reply.status(), reply.body(), delay));
	}

	public int calls(String path) {
		AtomicInteger count = calls.get(path);
		return count == null ? 0 : count.get();
	}

	public int totalCalls() {
		return calls.values().stream().mapToInt(AtomicInteger::get).sum();
	}

	public Map<String, String> lastForm(String path) {
		return lastForms.getOrDefault(path, Map.of());
	}

	public String lastAuthorization(String path) {
		return lastAuthorizations.get(path);
	}

	// 요청을 받는 순간(응답하기 전) 할 일. 예: 그때 앱이 빌려 간 DB 연결 수 재기. reset()이 지운다
	public void onRequest(String path, Runnable action) {
		onRequest.put(path, action);
	}

	@Override
	public void close() {
		server.stop(0);
	}

	private void handle(HttpExchange exchange) throws IOException {
		String path = exchange.getHttpContext().getPath();
		calls.computeIfAbsent(path, key -> new AtomicInteger()).incrementAndGet();
		lastForms.put(path, parseForm(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8)));
		String authorization = exchange.getRequestHeaders().getFirst("Authorization");
		if (authorization != null) {
			lastAuthorizations.put(path, authorization);
		}
		Runnable action = onRequest.get(path);
		if (action != null) {
			action.run();
		}
		Reply reply = replies.get(path);
		if (!reply.delay().isZero()) {
			try {
				Thread.sleep(reply.delay().toMillis());
			} catch (InterruptedException e) {
				Thread.currentThread().interrupt();
			}
		}
		byte[] bytes = reply.body().getBytes(StandardCharsets.UTF_8);
		exchange.getResponseHeaders().add("Content-Type", "application/json;charset=UTF-8");
		try {
			exchange.sendResponseHeaders(reply.status(), bytes.length);
			try (OutputStream out = exchange.getResponseBody()) {
				out.write(bytes);
			}
		} catch (IOException ignored) {
			// 클라이언트가 시간 초과로 먼저 끊은 경우
		} finally {
			exchange.close();
		}
	}

	private static Map<String, String> parseForm(String body) {
		Map<String, String> form = new HashMap<>();
		if (body.isEmpty()) {
			return form;
		}
		for (String pair : body.split("&")) {
			int eq = pair.indexOf('=');
			String key = eq < 0 ? pair : pair.substring(0, eq);
			String value = eq < 0 ? "" : pair.substring(eq + 1);
			form.put(URLDecoder.decode(key, StandardCharsets.UTF_8), URLDecoder.decode(value, StandardCharsets.UTF_8));
		}
		return form;
	}

	private record Reply(int status, String body, Duration delay) {
	}
}
