package com.msg.backend.domain.user.dao;

import com.msg.backend.domain.user.entity.User;
import com.msg.backend.global.error.BusinessException;
import com.msg.backend.global.security.ApiErrorResponder;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDateTime;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;

public interface UserRepository extends JpaRepository<User, Long> {

	Optional<User> findByEmail(String email);

	boolean existsByEmail(String email);

	// 이메일을 확인했다고 기록한다(이미 있으면 그대로). 로그인처럼 트랜잭션 밖에서 엔티티를 읽은 뒤에 쓴다
	@Transactional
	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("update User u set u.emailVerifiedAt = :now where u.id = :id and u.emailVerifiedAt is null")
	int markEmailVerified(Long id, LocalDateTime now);

	long countByRole(com.msg.backend.domain.user.entity.Role role);

	// 동의 변경과 대화 가져오기가 동시에 오면 차례로 처리한다
	// (철회해 대화를 지우는 사이에 가져오기가 동의를 확인하고 저장해 대화가 남는 것을 막는다)
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select u from User u where u.id = :id")
	Optional<User> findByIdForUpdate(Long id);

	// 로그인한 사용자 행을 읽는다(잠그지 않음). 토큰은 유효하지만 계정이 사라졌으면(탈퇴 직후 등) 401
	default User getLoginUser(Long id) {
		return findById(id)
				.orElseThrow(() -> new BusinessException(HttpStatus.UNAUTHORIZED, ApiErrorResponder.UNAUTHORIZED_MESSAGE));
	}

	// 로그인한 사용자 행을 잠가 읽는다 (findByIdForUpdate). 토큰은 유효하지만 계정이 사라졌으면(탈퇴 직후 등) 401
	default User lockLoginUser(Long id) {
		return findByIdForUpdate(id)
				.orElseThrow(() -> new BusinessException(HttpStatus.UNAUTHORIZED, ApiErrorResponder.UNAUTHORIZED_MESSAGE));
	}
}
