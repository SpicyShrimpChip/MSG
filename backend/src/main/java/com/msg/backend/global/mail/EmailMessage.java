package com.msg.backend.global.mail;

/**
 * 보낼 메일 한 통. 본문은 글자만 보낸다(HTML 없음: 링크 추적·이미지가 끼지 않고 스팸 판정에도 덜 걸린다).
 *
 * @param to      받는 주소
 * @param subject 제목
 * @param text    본문
 */
public record EmailMessage(String to, String subject, String text) {
}
