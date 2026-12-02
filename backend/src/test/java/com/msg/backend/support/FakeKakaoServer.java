package com.msg.backend.support;

/**
 * 카카오 인가·API 서버를 흉내 내는 로컬 서버 (실제 카카오는 부르지 않는다).
 * /oauth/token, /v2/user/me, /v1/user/unlink에 답한다. 기록·응답 바꾸기는 FakeOAuthServer.
 */
public class FakeKakaoServer extends FakeOAuthServer {

	public static final String TOKEN = "/oauth/token";
	public static final String ME = "/v2/user/me";
	public static final String UNLINK = "/v1/user/unlink";

	private FakeKakaoServer() {
		super("fake-kakao", TOKEN, ME, UNLINK);
	}

	public static FakeKakaoServer start() {
		FakeKakaoServer fake = new FakeKakaoServer();
		fake.startServing();
		return fake;
	}

	// 기본 응답: 토큰 발급 성공, 회원번호 4242·확인된 이메일·닉네임, 연결 끊기 성공
	@Override
	protected void defaultReplies() {
		reply(TOKEN, 200, "{\"access_token\":\"fake-kakao-access\",\"token_type\":\"bearer\"}");
		user(4242L, "kakao@example.com", true, true, "카카오닉");
		reply(UNLINK, 200, "{\"id\":4242}");
	}

	// 사용자 정보 응답을 정한다. email이 null이면 이메일 항목을 빼고(동의 안 함), nickname이 null이면 프로필을 뺀다
	public void user(long id, String email, boolean emailValid, boolean emailVerified, String nickname) {
		StringBuilder account = new StringBuilder("{");
		if (email != null) {
			account.append("\"has_email\":true,\"email_needs_agreement\":false,")
					.append("\"is_email_valid\":").append(emailValid).append(',')
					.append("\"is_email_verified\":").append(emailVerified).append(',')
					.append("\"email\":\"").append(email).append('"');
		} else {
			account.append("\"has_email\":true,\"email_needs_agreement\":true");
		}
		if (nickname != null) {
			account.append(",\"profile\":{\"nickname\":\"").append(nickname).append("\"}");
		}
		account.append('}');
		reply(ME, 200, "{\"id\":" + id + ",\"kakao_account\":" + account + "}");
	}
}
