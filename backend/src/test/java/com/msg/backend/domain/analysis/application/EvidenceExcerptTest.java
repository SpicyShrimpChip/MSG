package com.msg.backend.domain.analysis.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertTimeoutPreemptively;

import com.msg.backend.domain.conversation.dao.MessageHead;
import java.time.Duration;
import org.junit.jupiter.api.Test;

// 판단 근거로 보여 줄 메시지 앞부분: 마크다운 표시 걷기와 자르기
class EvidenceExcerptTest {

	@Test
	void 마크다운_표시만_걷고_짧은_글_수식_기호_빈_글은_그대로_둔다() {
		assertThat(EvidenceExcerpt.of("CBC는 IV를 쓰니까 오류가 전파 안 되는 거 맞지?"))
				.isEqualTo("CBC는 IV를 쓰니까 오류가 전파 안 되는 거 맞지?");
		assertThat(EvidenceExcerpt.of("**ECB (맞음)** - `E(P, K)`는 [위키](https://example.com/ecb) 참고"))
				.isEqualTo("ECB (맞음) - E(P, K)는 위키 참고");
		assertThat(EvidenceExcerpt.of("## 정리\n- 첫째\n1. 둘째\n> - 셋째\n---\n```java\nint x;\n```"))
				.isEqualTo("정리 첫째 둘째 셋째 int x;");
		assertThat(EvidenceExcerpt.of("C_i = E(P_i, K)이고 3*5*2 = 30")).isEqualTo("C_i = E(P_i, K)이고 3*5*2 = 30");
		assertThat(EvidenceExcerpt.of("")).isEmpty();
		assertThat(EvidenceExcerpt.of(null)).isEmpty();
	}

	@Test
	void 앞부분만_떼어_짝이_잘린_굵게_표시도_지운다() {
		String content = "가".repeat(390) + " **굵게 시작한 뒤 400자 밖에서 끝나는 글" + "나".repeat(50) + "**";
		assertThat(EvidenceExcerpt.of(content)).doesNotContain("*").endsWith(EvidenceExcerpt.ELLIPSIS);
	}

	@Test
	void 긴_글은_단어_경계에서_자르고_말줄임표를_붙인다() {
		String content = "블록 암호 모드 ".repeat(30);
		String excerpt = EvidenceExcerpt.of(content);
		assertThat(excerpt).endsWith(EvidenceExcerpt.ELLIPSIS);
		assertThat(excerpt.length()).isLessThanOrEqualTo(EvidenceExcerpt.MAX_LENGTH + 1);
		String body = excerpt.substring(0, excerpt.length() - 1);
		assertThat(content).startsWith(body + " ");
	}

	@Test
	void 띄어쓰기가_없으면_최대_길이에서_자른다() {
		String excerpt = EvidenceExcerpt.of("가".repeat(300));
		assertThat(excerpt).isEqualTo("가".repeat(EvidenceExcerpt.MAX_LENGTH) + EvidenceExcerpt.ELLIPSIS);
	}

	@Test
	void 이모지를_반으로_자르지_않는다() {
		String content = "가".repeat(EvidenceExcerpt.MAX_LENGTH - 1) + "😀" + "나".repeat(10);
		String excerpt = EvidenceExcerpt.of(content);
		assertThat(excerpt).isEqualTo("가".repeat(EvidenceExcerpt.MAX_LENGTH - 1) + EvidenceExcerpt.ELLIPSIS);
	}

	// 분석 결과 화면은 본문 전체 대신 DB에서 앞 MessageHead.HEAD_LENGTH자만 읽어 발췌한다. 400자 경계 근처에 이모지가 있어도,
	// H2(UTF-16 단위로 자름)와 PostgreSQL(문자 단위로 자름) 어느 쪽으로 읽어도 본문 전체로 만든 발췌와 같아야 한다
	@Test
	void DB에서_읽은_앞부분으로_만들어도_본문_전체와_발췌가_같다() {
		assertThat(MessageHead.HEAD_LENGTH).isGreaterThan(EvidenceExcerpt.HEAD_LENGTH);
		for (int prefix = 380; prefix <= 405; prefix++) {
			for (String tail : new String[] {"", "😀", "😀😀😀 끝", "😀".repeat(30), " 단어 " + "😀".repeat(5)}) {
				for (String body : new String[] {"가".repeat(prefix), "[링크](" + "x".repeat(prefix - 8) + ") "}) {
					String content = body + tail + "나".repeat(prefix % 3);
					String expected = EvidenceExcerpt.of(content);
					assertThat(EvidenceExcerpt.of(utf16Head(content))).as("H2 %d %s", prefix, tail).isEqualTo(expected);
					assertThat(EvidenceExcerpt.of(codePointHead(content))).as("PG %d %s", prefix, tail)
							.isEqualTo(expected);
				}
			}
		}
	}

	private static String utf16Head(String content) {
		return content.substring(0, Math.min(content.length(), MessageHead.HEAD_LENGTH));
	}

	private static String codePointHead(String content) {
		int count = content.codePointCount(0, content.length());
		return count <= MessageHead.HEAD_LENGTH ? content
				: content.substring(0, content.offsetByCodePoints(0, MessageHead.HEAD_LENGTH));
	}

	@Test
	void 아주_긴_메시지도_바로_끝난다() {
		String content = "**".repeat(500_000) + "[".repeat(200_000);
		assertTimeoutPreemptively(Duration.ofSeconds(1), () -> EvidenceExcerpt.of(content));
	}
}
