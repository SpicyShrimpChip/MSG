package com.msg.backend.support;

/**
 * 구글 토큰·사용자 정보 서버를 흉내 내는 로컬 서버 (실제 구글은 부르지 않는다).
 * /token(토큰 발급), /revoke(토큰 폐기), /v1/userinfo(사용자 정보)에 답한다. 기록·응답 바꾸기는 FakeOAuthServer.
 */
public class FakeGoogleServer extends FakeOAuthServer {

	public static final String TOKEN = "/token";
	public static final String REVOKE = "/revoke";
	public static final String USERINFO = "/v1/userinfo";
	public static final String ACCESS_TOKEN = "fake-google-access";

	private FakeGoogleServer() {
		super("fake-google", TOKEN, REVOKE, USERINFO);
	}

	public static FakeGoogleServer start() {
		FakeGoogleServer fake = new FakeGoogleServer();
		fake.startServing();
		return fake;
	}

	// 기본 응답: 토큰 발급 성공, 회원번호(sub) 1098·확인된 이메일·이름, 토큰 폐기 성공
	@Override
	protected void defaultReplies() {
		reply(TOKEN, 200, "{\"access_token\":\"" + ACCESS_TOKEN + "\",\"token_type\":\"Bearer\",\"expires_in\":3599,"
				+ "\"scope\":\"openid email profile\",\"id_token\":\"unused\"}");
		user("109876543210987654321", "google@example.com", true, "구글이름");
		reply(REVOKE, 200, "");
	}

	// 사용자 정보 응답을 정한다. email이 null이면 이메일 항목을 빼고, name이 null이면 이름을 뺀다
	public void user(String sub, String email, boolean emailVerified, String name) {
		StringBuilder body = new StringBuilder("{\"sub\":\"").append(sub).append('"');
		if (email != null) {
			body.append(",\"email\":\"").append(email).append("\",\"email_verified\":").append(emailVerified);
		}
		if (name != null) {
			body.append(",\"name\":\"").append(name).append('"');
		}
		body.append('}');
		reply(USERINFO, 200, body.toString());
	}
}
