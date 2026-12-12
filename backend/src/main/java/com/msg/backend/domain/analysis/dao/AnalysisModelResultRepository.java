package com.msg.backend.domain.analysis.dao;

import com.msg.backend.domain.analysis.entity.AnalysisModelResult;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface AnalysisModelResultRepository extends JpaRepository<AnalysisModelResult, Long> {

	// 화면용 칸만 (답변 원본 제외). 정렬은 부르는 쪽이 LlmProvider 순서로 한다
	@Query("select new com.msg.backend.domain.analysis.dao.ModelResultSummary(r.id, r.provider, r.model, r.status,"
			+ " r.errorCode, r.droppedEvidenceCount) from AnalysisModelResult r where r.runId = :runId")
	List<ModelResultSummary> findSummariesByRunId(Long runId);
}
