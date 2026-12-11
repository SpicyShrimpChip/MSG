package com.msg.backend.global.mail;

/**
 * 보낼 메일 한 통. html이 있으면 글자 본문과 함께 보내(multipart/alternative) HTML을 못 여는 메일 앱은 글자 본문을 보여 준다.
 * HTML에는 추적 링크·추적 이미지를 넣지 않는다(로고 이미지 하나만).
 *
 * @param to      받는 주소
 * @param subject 제목
 * @param text    글자 본문
 * @param html    HTML 본문. null이면 글자만 보낸다
 */
public record EmailMessage(String to, String subject, String text, String html) {
}
