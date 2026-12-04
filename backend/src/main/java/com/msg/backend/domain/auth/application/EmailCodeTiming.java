package com.msg.backend.domain.auth.application;

/**
 * 보낸 인증 코드의 남은 시간. 화면이 입력란 타이머와 "코드 다시 받기" 대기 시간을 이 값으로 센다
 * (화면에 10분·60초를 따로 적어 두면 서버 설정과 어긋나므로 서버가 알려 준다).
 *
 * @param expiresInSeconds   코드를 쓸 수 있는 남은 초
 * @param resendAfterSeconds 다시 받을 수 있을 때까지 남은 초. 0이면 바로 다시 받을 수 있다
 */
public record EmailCodeTiming(long expiresInSeconds, long resendAfterSeconds) {
}
