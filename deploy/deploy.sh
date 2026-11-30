#!/usr/bin/env bash
# 서버의 백엔드를 .env의 BACKEND_IMAGE(또는 환경변수 BACKEND_IMAGE)로 바꾼다: 이미지 받기 → 다시 띄우기 → 응답 확인.
# 손으로 할 때: .env의 태그를 고친 뒤 ./deploy.sh. 자동 배포(auto-deploy.sh)는 환경변수로 태그를 넘기고, 성공한 뒤에만 .env를 고친다.
# DB 데이터·업로드 파일·인증서는 볼륨에 있어 그대로 남는다.
set -euo pipefail

cd "$(dirname "$0")"

# 백엔드 이미지만 받는다. caddy·db는 움직이는 태그(caddy:2 등)라 매번 받으면 내보낼 때마다 함께 다시 만들어진다(없으면 up이 받는다)
docker compose pull backend
docker compose up -d

# 공개 API(공지 목록)가 응답할 때까지 최대 2분 기다린다. 처음 띄울 때는 Flyway가 테이블을 만드느라 조금 더 걸린다
for _ in $(seq 1 24); do
	if docker compose exec -T caddy wget -q -O /dev/null http://backend:8080/api/notices; then
		echo "백엔드가 응답해요."
		docker compose ps
		# 응답을 확인한 뒤에 지운다(실패하면 되돌릴 이전 이미지가 남아 있게).
		# 컨테이너가 쓰지 않는 이미지 중 만든 지 3일 지난 것: 지난 sha 태그 백엔드 이미지가 디스크에 쌓이지 않게 한다
		docker image prune -af --filter "until=72h" > /dev/null
		exit 0
	fi
	sleep 5
done

echo "백엔드가 2분 안에 응답하지 않았어요. 로그를 확인해 주세요: docker compose logs --tail=100 backend" >&2
exit 1
