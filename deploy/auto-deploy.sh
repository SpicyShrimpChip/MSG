#!/usr/bin/env bash
# production 브랜치가 바뀌면 운영 백엔드를 그 버전으로 바꾼다. systemd 타이머가 1분마다 ubuntu 계정으로 실행한다(deploy/systemd/).
# 배포할 이미지는 production의 마지막 백엔드 변경 커밋 태그(sha-<앞 7자리>)다. 아직 GHCR에 없으면 다음 실행 때 다시 본다.
# 바깥에 여는 포트나 키 없이 서버가 GitHub(공개 레포)와 GHCR(공개 이미지)에서 받아 오기만 한다. 로그: journalctl -u msg-auto-deploy
set -euo pipefail

# 실행 중에 git이 이 파일을 새 버전으로 바꿔도 끝까지 같은 내용으로 돌도록 전체를 { } 하나로 먼저 읽는다
{
	cd "$(dirname "$0")/.."

	# 앞 실행(배포)이 아직 돌고 있으면 이번은 건너뛴다
	exec 9> /tmp/msg-auto-deploy.lock
	flock -n 9 || exit 0

	image=ghcr.io/spicyshrimpchip/msg-backend
	git fetch --quiet origin production
	target=$(git rev-parse origin/production)
	current=$(git rev-parse HEAD)
	branch=$(git rev-parse --abbrev-ref HEAD)
	want="$image:sha-$(git log -1 --format=%H "$target" -- backend | cut -c1-7)"
	have=$(sed -n 's/^BACKEND_IMAGE=//p' deploy/.env | tail -n 1)

	if [ "$branch" = production ] && [ "$current" = "$target" ] && [ "$have" = "$want" ]; then
		exit 0
	fi
	if ! docker manifest inspect "$want" > /dev/null 2>&1; then
		echo "이미지 $want가 아직 없어 다음에 다시 확인해요."
		exit 0
	fi

	echo "배포 시작: ${current:0:7} → ${target:0:7}, $want"
	caddyfile_changed=no
	git diff --quiet "$current" "$target" -- deploy/Caddyfile || caddyfile_changed=yes

	git checkout --quiet production
	git merge --ff-only --quiet origin/production
	cd deploy
	if grep -q '^BACKEND_IMAGE=' .env; then
		sed -i "s|^BACKEND_IMAGE=.*|BACKEND_IMAGE=$want|" .env
	else
		echo "BACKEND_IMAGE=$want" >> .env
	fi
	./deploy.sh
	# Caddyfile은 파일로 붙여 두어 바뀌어도 컨테이너가 다시 만들어지지 않는다
	if [ "$caddyfile_changed" = yes ]; then
		docker compose restart caddy
	fi
	echo "배포 끝: ${target:0:7}"
	exit 0
}
