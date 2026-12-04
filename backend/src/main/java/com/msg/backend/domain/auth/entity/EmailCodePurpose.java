package com.msg.backend.domain.auth.entity;

/** 인증 코드를 어디에 쓰는지. 용도가 다르면 코드도 따로다(가입 코드로 비밀번호를 바꿀 수 없다). */
public enum EmailCodePurpose {

	SIGNUP("회원가입"),
	PASSWORD_RESET("비밀번호 재설정"),
	// 가입 때 이메일을 확인하지 않은 계정이 로그인할 때 한 번 확인한다 (app.email-verification.login)
	LOGIN("이메일 확인");

	private final String label;

	EmailCodePurpose(String label) {
		this.label = label;
	}

	/** 메일 본문에 쓰는 이름 */
	public String label() {
		return label;
	}
}
