package com.msg.backend.domain.usagestats.api;

import com.msg.backend.domain.usagestats.application.ClientFailureService;
import com.msg.backend.domain.usagestats.dto.ClientFailureRequest;
import com.msg.backend.global.common.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "사용 통계")
@RestController
@RequiredArgsConstructor
public class ClientFailureController {

	private final ClientFailureService clientFailureService;

	@Operation(summary = "화면의 요청 실패 알리기", description = "시간 초과·네트워크 끊김·서버 5xx를 익명으로 남긴다(누가 보냈는지 남기지 않고, "
			+ "경로의 숫자 id는 {id}로 바꾼다). 로그인한 사용자만. 24시간 상한을 넘으면 받기만 하고 남기지 않는다.")
	@PostMapping("/api/client-failures")
	public ApiResponse<Void> report(@Valid @RequestBody ClientFailureRequest request) {
		clientFailureService.record(request);
		return ApiResponse.success(null);
	}
}
