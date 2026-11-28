package com.msg.backend.domain.analysis.dao;

import com.msg.backend.domain.analysis.entity.AnalysisRun;
import com.msg.backend.domain.analysis.entity.AnalysisRunStatus;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

// 모든 조회에 소유자(userId) 조건을 함께 건다. 남의 분석은 없는 것과 같게 다룬다
public interface AnalysisRunRepository extends JpaRepository<AnalysisRun, Long> {

	Optional<AnalysisRun> findByIdAndUserId(Long id, Long userId);

	Optional<AnalysisRun> findFirstByUserIdAndCourseIdAndStatusInOrderByIdDesc(Long userId, Long courseId,
			Collection<AnalysisRunStatus> statuses);

	// 상태와 상관없이 과목에서 가장 나중에 시작한 분석 (진행 중·실패 포함)
	Optional<AnalysisRun> findFirstByUserIdAndCourseIdOrderByIdDesc(Long userId, Long courseId);

	boolean existsByUserIdAndStatusAndCreatedAtAfter(Long userId, AnalysisRunStatus status, LocalDateTime after);

	@Query("select r.id from AnalysisRun r where r.userId = :userId")
	List<Long> findIdsByUserId(Long userId);

	@Query("select distinct c.runId from AnalysisRunConversation c where c.conversationId = :conversationId")
	List<Long> findIdsUsingConversation(Long conversationId);

	// 모델 결과·판단·근거·비교·사용한 대화 기록은 외래 키(ON DELETE CASCADE)로 DB가 함께 지운다.
	// 피드백의 analysis_run_id는 NULL이 된다
	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("delete from AnalysisRun r where r.id in :ids")
	int deleteAllByIdIn(Collection<Long> ids);

	// 서버가 켜질 때: 그 전에 시작해 RUNNING으로 남은 분석(실행하던 서버가 멈춤)을 끝나지 못한 것(FAILED)으로 바꾼다
	@Transactional
	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("update AnalysisRun r set r.status = com.msg.backend.domain.analysis.entity.AnalysisRunStatus.FAILED,"
			+ " r.completedAt = :now where r.status = com.msg.backend.domain.analysis.entity.AnalysisRunStatus.RUNNING"
			+ " and r.createdAt < :before")
	int failRunningCreatedBefore(LocalDateTime before, LocalDateTime now);
}
