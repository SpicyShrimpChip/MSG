package com.msg.backend.domain.auth.application;

import com.msg.backend.domain.auth.entity.SocialProvider;

/**
 * 소셜 로그인 제공사 하나(카카오·구글). 컨트롤러는 제공사를 몰라도 이 순서로 부른다:
 * authorizeUrl로 보냄 → 돌아온 code로 signIn → 가입을 거절하면 discard로 제공사 쪽 연결을 정리.
 * 실패·시간 초과는 SocialLoginException(FAILED). 코드·토큰·키는 로그에 남기지 않는다.
 */
public interface SocialOAuthClient {

	SocialProvider provider();

	// 키·Redirect URI가 모두 있으면 true. 없으면 버튼을 숨기고 시작 주소도 로그인 화면으로 돌려보낸다
	boolean enabled();

	// 제공사 로그인·동의 화면 주소
	String authorizeUrl(String state);

	// 인가 코드로 토큰을 받아 사용자 정보를 읽는다(토큰은 저장하지 않는다)
	SocialSignIn signIn(String code);

	/**
	 * 동의는 했지만 MSG가 가입을 거절했을 때(이메일 없음·확인 안 된 이메일·같은 이메일 충돌·재가입 제한) 제공사 쪽에 남은
	 * 연결을 정리한다. 카카오는 회원번호로 연결 끊기, 구글은 이번에 받은 토큰 폐기.
	 */
	void discard(SocialSignIn signIn);
}
