package com.msg.backend.domain.analysis.dto;

import com.msg.backend.domain.quiz.dto.ConceptQuizStatsResponse;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.LocalDateTime;
import java.util.List;

/**
 * 분석 한 번의 결과. ai로 시작하는 필드는 AI가 쓴 글이고, 나머지(상태 비교·순서·개수)는 코드가 정한 값이다.
 * 모델 비교는 정확도나 숙련도 점수가 아니다 (화면에 "정확도 67%"처럼 보여 주지 않는다).
 */
public record AnalysisRunResponse(
		Long id,
		Long courseId,
		@Schema(allowableValues = {"running", "completed", "partial", "failed"},
				description = "completed: 부른 모델 모두 성공 / partial: 일부 성공 / failed: 성공한 모델 없음") String status,
		@Schema(description = "모델에 준 지시문 버전") String promptVersion,
		LocalDateTime createdAt,
		LocalDateTime completedAt,
		Input input,
		List<ModelResult> models,
		@Schema(description = "개념별 결과. studyOrder 순서로 정렬돼 있다") List<ConceptResult> concepts) {

	public AnalysisRunResponse withConcepts(List<ConceptResult> next) {
		return new AnalysisRunResponse(id, courseId, status, promptVersion, createdAt, completedAt, input, models, next);
	}

	public record Input(
			int conversationCount,
			@Schema(description = "모델로 보낸 메시지 수 (키워드 앞뒤 메시지만 보낸다)") int messageCount,
			@Schema(description = "길어서 뒤를 잘라 보낸 메시지 수") int truncatedMessageCount) {
	}

	public record ModelResult(
			@Schema(allowableValues = {"gpt", "claude", "gemini"}) String provider,
			String model,
			@Schema(allowableValues = {"succeeded", "failed", "invalid_output", "not_configured"}) String status,
			@Schema(description = "실패·미설정 이유 (사용자용 문구). 성공이면 null") String message,
			int judgedConceptCount,
			@Schema(description = "검증에서 버린 근거 수 (보내지 않은 메시지, 말한 사람이 맞지 않는 근거)") int droppedEvidenceCount) {
	}

	public record ConceptResult(
			String concept,
			Comparison comparison,
			@Schema(description = "모델별 판단 (성공한 모델 중 이 개념을 판단한 것만)") List<Judgment> judgments,
			@Schema(description = "사용자가 남긴 학습 피드백. 없으면 null") FeedbackResponse feedback,
			@Schema(description = "추천 학습 순서 (1부터, 코드 규칙). 더 공부할래요가 맨 앞. 숙련도가 나오면 그 단계(보완 필요 → 보통, 강점은 맨 뒤), 근거 부족이면 모델 판단(이해 부족 → 부분 이해 → 의견 불일치 → 근거 부족 → 이해)") int studyOrder,
			@Schema(description = "이미 알아요를 남겨 확인 퀴즈를 권하는지") boolean recommendConfirmQuiz,
			@Schema(description = "이 개념의 퀴즈 결과 (코드 집계, AI 판단과 따로). 퀴즈 기록이 없으면 null")
			ConceptQuizStatsResponse quiz,
			@Schema(description = "숙련도 단계와 근거 (코드 계산, AI 판단·점수와 따로). 화면은 숫자 대신 단계와 근거를 보여 준다")
			Mastery mastery,
			@Schema(description = "오개념 후보: 잘못된 자기 설명을 지적한 모델 수. 확정이 아니라 확인 퀴즈로 확인할 후보")
			Misconception misconception,
			@Schema(description = "검증 상태 (코드 규칙): 모델 의견 비교와 실제 퀴즈 결과를 함께 본 값. 정확도가 아니다")
			Verification verification) {

		public ConceptResult withMastery(Mastery next) {
			return new ConceptResult(concept, comparison, judgments, feedback, studyOrder, recommendConfirmQuiz, quiz,
					next, misconception, verification);
		}
	}

	public record Misconception(
			@Schema(description = "오개념 후보를 낸 모델 수") int flaggedCount,
			@Schema(description = "이 개념을 판단한 모델 수") int judgedCount) {
	}

	public record Verification(
			@Schema(allowableValues = {"verified", "partial", "needs_check", "insufficient", "failed"},
					description = "verified: AI 판단과 확인 퀴즈가 같은 방향(모든 모델 판단) / partial: AI 추정만 있거나 모델 하나·일부 실패 / "
							+ "needs_check: 의견 불일치·퀴즈와 반대·오개념 후보 / insufficient: 근거 부족으로 판단 보류 / failed: 판단한 모델 없음") String status,
			@Schema(description = "판단 이유 (코드가 만든 문장)") List<String> reasons,
			@Schema(description = "판단 보류·확인이 필요한 이유. 없으면 null") String holdReason,
			@Schema(allowableValues = {"consistent", "contradicts", "not_compared", "no_quiz"},
					description = "AI 판단과 실제 퀴즈 결과 비교") String quizComparison,
			@Schema(description = "확인 퀴즈를 권하는지 (검증 완료가 아니면 true)") boolean recommendCheckQuiz) {
	}

	@Schema(description = "개념 하나의 숙련도. 점수는 LLM이 아니라 규칙(app.mastery)으로 계산한 값이고 정확도가 아니다. 설계: docs/frontend-requests.md 5-10절")
	public record Mastery(
			@Schema(allowableValues = {"insufficient_evidence", "needs_work", "normal", "strong"},
					description = "근거 부족 / 보완 필요 / 보통 / 강점. 근거 부족은 이해 부족이 아니다") String level,
			@Schema(description = "점수 (0~1). 근거 부족이면 null. 화면에 숫자로 보여 주지 않는다") Double score,
			@Schema(description = "모은 근거 무게 합") double evidenceWeight,
			@Schema(description = "세어 넣은 퀴즈 문제 수 (채점이 끝나고 만점이 있는 문제만)") int quizGradedCount,
			@Schema(description = "문제별 평균 득점률 (0~1, 문제마다 점수 ÷ 만점의 평균). 퀴즈 근거가 없으면 null") Double quizRate,
			@Schema(description = "세어 넣은 대화 수 (사용자가 쓴 근거 메시지가 있는 대화)") int conversationCount,
			@Schema(allowableValues = {"understood", "partial", "not_understood"},
					description = "대화에 적용한 상태. 대화 근거를 세지 않았으면 null") String conversationStatus,
			@Schema(description = "산식 버전: 앞 번호 + \"-\" + 숫자 설정 지문 8자리 (예: 2-a1b3c9d2). 숫자 설정만 바꿔도 달라진다. "
					+ "산식 1 기록은 지문 없이 \"1\"") String formulaVersion,
			@Schema(description = "근거 부족일 때 단계가 나오려면 더 풀어야 하는 퀴즈 문제 수 (모두 채점된다고 보고 셈). 근거가 충분하면 null")
			Integer quizNeeded,
			@Schema(description = "이 개념의 숙련도 기록 (오래된 것부터, 최근 30개까지). 단계나 근거가 바뀌었을 때만 한 줄씩 남는다")
			List<MasteryRecord> history) {

		public Mastery withHistory(List<MasteryRecord> next) {
			return new Mastery(level, score, evidenceWeight, quizGradedCount, quizRate, conversationCount,
					conversationStatus, formulaVersion, quizNeeded, next);
		}
	}

	@Schema(description = "숙련도 기록 한 줄 (변화 추이). 규칙으로 계산한 값이고 정확도가 아니다")
	public record MasteryRecord(
			LocalDateTime recordedAt,
			@Schema(allowableValues = {"insufficient_evidence", "needs_work", "normal", "strong"}) String level,
			int quizGradedCount,
			@Schema(description = "문제별 평균 득점률 (0~1, 문제마다 점수 ÷ 만점의 평균). 퀴즈 근거가 없으면 null. "
					+ "산식 1 기록은 점수 합 비율(얻은 점수 ÷ 만점 합)") Double quizRate,
			int conversationCount,
			@Schema(allowableValues = {"understood", "partial", "not_understood"}) String conversationStatus,
			String formulaVersion) {
	}

	public record Comparison(
			@Schema(allowableValues = {"unanimous", "majority", "disagreement", "single_model", "no_result"}) String outcome,
			@Schema(allowableValues = {"understood", "partial", "not_understood", "insufficient_evidence"},
					description = "일치한 상태. 의견 불일치·결과 없음이면 null") String status,
			@Schema(description = "이 개념을 판단한 모델 수") int judgedCount,
			@Schema(description = "그중 같은 판단을 한 모델 수") int agreeCount,
			@Schema(description = "이번 분석에서 부른 모델 수 (미설정 제외)") int calledCount) {
	}

	public record Judgment(
			@Schema(allowableValues = {"gpt", "claude", "gemini"}) String provider,
			String model,
			@Schema(description = "비교에 쓴 상태") String status,
			@Schema(description = "모델이 보고한 상태 (원본)") String reportedStatus,
			@Schema(description = "status가 reportedStatus와 다른 이유 (코드). 같으면 null") String adjustedReason,
			String aiReason,
			String aiNeedsCheck,
			String aiRecommendedActivity,
			List<Evidence> evidence,
			@Schema(description = "오개념 후보: 사용자가 혼동했다고 본 내용 (AI). 잘못된 설명 근거가 없으면 null") String aiMisconception) {
	}

	public record Evidence(
			Long messageId,
			Long conversationId,
			String conversationTitle,
			@Schema(allowableValues = {"user", "assistant"}) String role,
			@Schema(allowableValues = {"user_explanation", "user_solution", "user_question", "ai_explanation"}) String kind,
			String aiNote,
			@Schema(description = "메시지 앞부분. 마크다운 표시(제목·목록·굵게·코드·링크)를 걷어 내고 120자 안쪽에서 단어 경계로 자르며, 잘렸으면 끝에 …") String excerpt,
			@Schema(allowableValues = {"confusion_expressed", "re_explanation_request", "deepening_question",
					"incorrect_explanation", "correct_explanation", "application", "no_signal"},
					description = "학습 행동 (AI 분류, 사용자 메시지만). concept-analysis-v1 결과와 AI 메시지는 null") String behavior) {
	}
}
