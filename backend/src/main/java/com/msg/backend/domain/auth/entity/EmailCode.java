package com.msg.backend.domain.auth.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** 메일로 보낸 인증 코드 한 건. 원문은 저장하지 않고 해시만 둔다 (EmailCodeService, V7) */
@Entity
@Table(name = "email_code")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class EmailCode {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false, length = 254)
	private String email;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 20)
	private EmailCodePurpose purpose;

	@Column(nullable = false, length = 100)
	private String codeHash;

	@Column(nullable = false)
	private int attempts;

	@Column(nullable = false)
	private LocalDateTime createdAt;

	@Column(nullable = false)
	private LocalDateTime expiresAt;

	private LocalDateTime consumedAt;

	public EmailCode(String email, EmailCodePurpose purpose, String codeHash, LocalDateTime now, LocalDateTime expiresAt) {
		this.email = email;
		this.purpose = purpose;
		this.codeHash = codeHash;
		this.attempts = 0;
		this.createdAt = now;
		this.expiresAt = expiresAt;
	}

	/** 아직 맞는 코드를 받을 수 있는지 (쓰지 않았고 기간 안) */
	public boolean isUsable(LocalDateTime now) {
		return consumedAt == null && expiresAt.isAfter(now);
	}

	public void recordFailure() {
		attempts++;
	}

	public void consume(LocalDateTime now) {
		consumedAt = now;
	}
}
