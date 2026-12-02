package com.msg.backend.domain.material.application;

import static org.assertj.core.api.Assertions.assertThat;

import com.msg.backend.domain.conversation.application.PersonalInfoDetector;
import com.msg.backend.domain.material.dto.MaskedPersonalInfo;
import org.junit.jupiter.api.Test;

// 자료 본문을 외부 AI로 보내기 전에 개인정보를 가리고, 어디서 무엇을 가렸는지 위치 표시로 찾는다
class MaterialAiGateMaskTest {

	private final PersonalInfoDetector detector = new PersonalInfoDetector();

	@Test
	void 가린_곳을_위치와_종류별로_센다() {
		String text = "[p. 1]\n공개키 암호\n\n[p. 3]\n문의 me@example.com, 010-1234-5678\n전화 010-9876-5432";

		MaterialAiGate.Masked masked = MaterialAiGate.mask(detector, text);

		assertThat(masked.text()).doesNotContain("me@example.com", "010-1234-5678", "010-9876-5432")
				.contains("[p. 1]", "[p. 3]", "공개키 암호", "문의 [가린 개인정보], [가린 개인정보]");
		assertThat(masked.masked()).containsExactly(
				new MaskedPersonalInfo("p. 3", "이메일", 1),
				new MaskedPersonalInfo("p. 3", "전화번호", 2));
	}

	@Test
	void 개인정보가_없으면_그대로_보낸다() {
		String text = "[슬라이드 2]\n이진수 1011101011000을 16진수로, 사설 주소 192.168.0.1";

		MaterialAiGate.Masked masked = MaterialAiGate.mask(detector, text);

		assertThat(masked.text()).isEqualTo(text);
		assertThat(masked.masked()).isEmpty();
	}

	@Test
	void 위치_표시가_없는_글이면_위치는_null() {
		MaterialAiGate.Masked masked = MaterialAiGate.mask(detector, "공인 주소 8.8.8.8 로 접속");

		assertThat(masked.text()).isEqualTo("공인 주소 [가린 개인정보] 로 접속");
		assertThat(masked.masked()).containsExactly(new MaskedPersonalInfo(null, "IP 주소", 1));
	}
}
