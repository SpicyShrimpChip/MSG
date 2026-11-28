package com.msg.backend.domain.usagestats.dao;

import com.msg.backend.domain.usagestats.entity.AiCallStat;
import java.time.LocalDateTime;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

public interface AiCallStatRepository extends JpaRepository<AiCallStat, Long> {

	@Transactional
	@Modifying
	@Query("delete from AiCallStat s where s.createdAt < :before")
	int deleteOlderThan(LocalDateTime before);
}
