package com.msg.backend.domain.usagestats.dao;

import com.msg.backend.domain.usagestats.entity.ClientRequestFailure;
import java.time.LocalDateTime;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

public interface ClientRequestFailureRepository extends JpaRepository<ClientRequestFailure, Long> {

	long countByCreatedAtAfter(LocalDateTime after);

	@Transactional
	@Modifying
	@Query("delete from ClientRequestFailure f where f.createdAt < :before")
	int deleteOlderThan(LocalDateTime before);
}
