package com.msg.backend.domain.auth.application;

import com.msg.backend.global.error.BusinessException;
import org.springframework.http.HttpStatus;

/** 인증 코드 확인 결과 (EmailCodeService.verify). 확인 기록(틀린 횟수)을 먼저 저장한 뒤 호출한 쪽이 {@link #orThrow()}로 막는다 */
public enum EmailCodeCheck {

	VALID(null),
	INVALID("인증 코드가 맞지 않아요. 메일의 6자리 코드를 다시 확인해 주세요."),
	EXPIRED("인증 코드가 만료됐거나 이미 쓴 코드예요. 새 코드를 받아 주세요."),
	TOO_MANY_ATTEMPTS("인증 코드를 여러 번 틀렸어요. 새 코드를 받아 주세요.");

	private final String message;

	EmailCodeCheck(String message) {
		this.message = message;
	}

	/** 사용자에게 보여 줄 문구. VALID는 null */
	public String message() {
		return message;
	}

	public boolean valid() {
		return this == VALID;
	}

	/** 맞는 코드가 아니면 400 */
	public void orThrow() {
		if (!valid()) {
			throw new BusinessException(HttpStatus.BAD_REQUEST, message);
		}
	}
}
