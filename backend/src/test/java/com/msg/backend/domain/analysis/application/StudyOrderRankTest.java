package com.msg.backend.domain.analysis.application;

import static org.assertj.core.api.Assertions.assertThat;

import com.msg.backend.domain.analysis.entity.ConceptConsensus;
import com.msg.backend.domain.analysis.entity.ConsensusOutcome;
import com.msg.backend.domain.analysis.entity.UnderstandingStatus;
import org.junit.jupiter.api.Test;

// 추천 순서: 숙련도가 나온 개념은 그 단계로, 근거 부족이면 모델 판단으로 놓는다
class StudyOrderRankTest {

	private static final String INSUFFICIENT = MasteryCalculator.Level.INSUFFICIENT_EVIDENCE.apiValue();

	private static ConceptConsensus judged(UnderstandingStatus status) {
		return ConceptConsensus.of(1L, "key", "개념", ConsensusOutcome.UNANIMOUS, status, 3, 3, 3);
	}

	@Test
	void 퀴즈로_강점이_된_개념은_모델이_이해_부족이라_해도_맨_뒤로_간다() {
		int strongButModelWeak = AnalysisQueryService.rank(judged(UnderstandingStatus.NOT_UNDERSTOOD),
				MasteryCalculator.Level.STRONG.apiValue());
		int modelUnderstood = AnalysisQueryService.rank(judged(UnderstandingStatus.UNDERSTOOD), INSUFFICIENT);

		assertThat(strongButModelWeak).isGreaterThan(modelUnderstood);
	}

	@Test
	void 보완_필요는_이해_부족과_보통은_부분_이해와_같은_자리다() {
		assertThat(AnalysisQueryService.rank(judged(UnderstandingStatus.UNDERSTOOD),
				MasteryCalculator.Level.NEEDS_WORK.apiValue()))
				.isEqualTo(AnalysisQueryService.rank(judged(UnderstandingStatus.NOT_UNDERSTOOD), INSUFFICIENT));
		assertThat(AnalysisQueryService.rank(judged(UnderstandingStatus.UNDERSTOOD),
				MasteryCalculator.Level.NORMAL.apiValue()))
				.isEqualTo(AnalysisQueryService.rank(judged(UnderstandingStatus.PARTIAL), INSUFFICIENT));
	}

	@Test
	void 숙련도가_근거_부족이면_모델_판단_순서를_따른다() {
		ConceptConsensus disagreement = ConceptConsensus.of(1L, "key", "개념", ConsensusOutcome.DISAGREEMENT, null,
				3, 1, 3);

		assertThat(AnalysisQueryService.rank(judged(UnderstandingStatus.NOT_UNDERSTOOD), INSUFFICIENT))
				.isLessThan(AnalysisQueryService.rank(judged(UnderstandingStatus.PARTIAL), INSUFFICIENT));
		assertThat(AnalysisQueryService.rank(judged(UnderstandingStatus.PARTIAL), INSUFFICIENT))
				.isLessThan(AnalysisQueryService.rank(disagreement, INSUFFICIENT));
		assertThat(AnalysisQueryService.rank(disagreement, INSUFFICIENT))
				.isLessThan(AnalysisQueryService.rank(judged(UnderstandingStatus.INSUFFICIENT_EVIDENCE), INSUFFICIENT));
		assertThat(AnalysisQueryService.rank(judged(UnderstandingStatus.INSUFFICIENT_EVIDENCE), INSUFFICIENT))
				.isLessThan(AnalysisQueryService.rank(judged(UnderstandingStatus.UNDERSTOOD), INSUFFICIENT));
	}
}
