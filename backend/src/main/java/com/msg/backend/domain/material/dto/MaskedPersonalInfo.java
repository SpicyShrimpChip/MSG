package com.msg.backend.domain.material.dto;

import io.swagger.v3.oas.annotations.media.Schema;

// 자료 본문을 외부 AI로 보내기 전에 가린 개인정보(위치·종류·개수). 가린 글자는 담지 않는다. frontend/src/types/material.ts와 같은 모양
public record MaskedPersonalInfo(
		@Schema(description = "가린 곳의 위치(p. 3, 슬라이드 2, 문단 4). 위치 표시가 없는 글이면 null") String location,
		@Schema(description = "개인정보 종류(이메일, 전화번호, 주민등록번호, 카드번호, 계좌번호, 키·토큰, IP 주소)") String kind,
		@Schema(description = "그 위치에서 가린 개수") int count) {
}
