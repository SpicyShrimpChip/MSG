package com.msg.backend.domain.usagestats.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

// 화면이 알려 준 요청 실패 하나 (V6 client_request_failure). 사용자와 연결하지 않는다
@Entity
@Table(name = "client_request_failure")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ClientRequestFailure {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false, length = 10)
	private String method;

	@Column(nullable = false, length = 150)
	private String path;

	@Column(nullable = false)
	private int status;

	@Column(nullable = false, length = 20)
	private String kind;

	@Column(nullable = false)
	private long elapsedMs;

	@Column(nullable = false)
	private boolean mobile;

	@Column(nullable = false)
	private LocalDateTime createdAt;

	public static ClientRequestFailure of(String method, String path, int status, String kind, long elapsedMs,
			boolean mobile, LocalDateTime createdAt) {
		ClientRequestFailure failure = new ClientRequestFailure();
		failure.method = method;
		failure.path = path;
		failure.status = status;
		failure.kind = kind;
		failure.elapsedMs = elapsedMs;
		failure.mobile = mobile;
		failure.createdAt = createdAt;
		return failure;
	}
}
