package com.msg.backend.domain.auth.application;

/**
 * 제공사에서 로그인을 마치고 받은 것. 토큰은 거절 때 정리(discard)에만 쓰고 저장하지 않는다.
 *
 * @param profile     제공사 사용자 정보
 * @param accessToken 이번 로그인에서 받은 Access Token
 */
public record SocialSignIn(SocialProfile profile, String accessToken) {

	// 토큰이 로그·예외 메시지에 찍히지 않게 한다
	@Override
	public String toString() {
		return "SocialSignIn[provider=" + profile.provider() + "]";
	}
}
