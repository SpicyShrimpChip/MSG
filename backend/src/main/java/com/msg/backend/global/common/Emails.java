package com.msg.backend.global.common;

import java.util.Locale;

/** 이메일 주소 비교 규칙. 저장·조회·인증 코드 모두 이 값으로 맞춘다 (앞뒤 공백을 떼고 소문자) */
public final class Emails {

	private Emails() {
	}

	public static String normalize(String email) {
		return email.strip().toLowerCase(Locale.ROOT);
	}
}
