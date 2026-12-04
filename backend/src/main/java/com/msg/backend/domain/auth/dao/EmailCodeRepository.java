package com.msg.backend.domain.auth.dao;

import com.msg.backend.domain.auth.entity.EmailCode;
import com.msg.backend.domain.auth.entity.EmailCodePurpose;
import jakarta.persistence.LockModeType;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface EmailCodeRepository extends JpaRepository<EmailCode, Long> {

	// 가장 최근 코드 (다시 보내기 간격 확인)
	Optional<EmailCode> findFirstByEmailAndPurposeOrderByCreatedAtDescIdDesc(String email, EmailCodePurpose purpose);

	// 가장 최근 코드를 잠가 읽는다. 같은 코드로 동시에 확인해도 틀린 횟수가 빠지지 않고 한 번만 쓰이게 한다
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select c from EmailCode c where c.email = :email and c.purpose = :purpose order by c.createdAt desc, c.id desc")
	List<EmailCode> findLatestForUpdate(String email, EmailCodePurpose purpose, Limit limit);

	// 기간 안에 보낸 코드 수 (하루 발송 상한)
	long countByEmailAndPurposeAndCreatedAtAfter(String email, EmailCodePurpose purpose, LocalDateTime since);

	@Modifying
	@Query("delete from EmailCode c where c.createdAt < :before")
	int deleteCreatedBefore(LocalDateTime before);

	@Modifying
	@Query("delete from EmailCode c where c.email = :email")
	int deleteAllByEmail(String email);
}
