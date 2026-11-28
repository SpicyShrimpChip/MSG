package com.msg.backend.global.llm;

/**
 * 익명 AI 호출 통계. 실제로 제공사에 보낸 호출마다 기능 이름·제공사·결과·걸린 시간·토큰을 남긴다.
 * 사용자 정보는 받지 않으므로 탈퇴해도 남는다(누구의 호출인지 알 수 없다). 걸린 시간·실패를 보고 시간 예산·백그라운드 전환을 정하는 데 쓴다.
 */
public interface AiCallStats {

	/** 아무것도 남기지 않는다 (단위 테스트용) */
	AiCallStats NONE = (feature, client, outcome) -> {
	};

	void record(String feature, LlmClient client, ModelInvoker.Outcome outcome);
}
