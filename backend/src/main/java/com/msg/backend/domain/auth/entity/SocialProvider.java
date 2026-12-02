package com.msg.backend.domain.auth.entity;

import java.util.Arrays;
import java.util.Locale;
import java.util.Optional;

// 소셜 로그인 제공사. DB에는 이름(KAKAO)으로, API·주소에는 소문자(kakao)로 쓴다. 순서는 로그인 화면 버튼 순서다
public enum SocialProvider {
	KAKAO("카카오"),
	GOOGLE("구글");

	private final String displayName;

	SocialProvider(String displayName) {
		this.displayName = displayName;
	}

	public String apiValue() {
		return name().toLowerCase(Locale.ROOT);
	}

	// 사용자에게 보이는 문구용 이름
	public String displayName() {
		return displayName;
	}

	// 주소의 소문자 이름(kakao, google)으로 찾는다. 모르는 이름이면 빈 값
	public static Optional<SocialProvider> fromApiValue(String value) {
		return Arrays.stream(values()).filter(provider -> provider.apiValue().equals(value)).findFirst();
	}
}
