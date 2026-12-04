package com.msg.backend.global.mail;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * 메일 발송 (app.mail). SMTP 서버 주소·계정은 스프링 기본 설정(spring.mail.*)으로 받는다.
 * SMTP 주소와 보내는 주소가 모두 있어야 켜진다. 하나라도 비면 메일 기능을 쓰는 화면을 숨기고 API는 503이다(로컬·테스트·CI, 키를 빠뜨린 배포).
 *
 * @param from     보내는 주소. 운영은 SES에서 확인한 도메인의 주소(noreply@mystudyguide.dev). 비면 꺼짐
 * @param fromName 받는 사람에게 보이는 보낸 사람 이름
 * @param logOnly  true면 실제로 보내지 않고 받는 주소·제목·본문(인증 코드 포함)을 서버 로그에 남긴다. 로컬 개발 전용이라
 *                 운영(application-prod.yaml)은 값을 고정으로 false로 둔다
 */
@ConfigurationProperties(prefix = "app.mail")
public record EmailProperties(String from, String fromName, boolean logOnly) {
}
