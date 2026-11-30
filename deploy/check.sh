#!/usr/bin/env bash
# 운영 서버 상태를 한 번에 본다. 항목마다 "정상" 또는 "확인 필요"를 찍고, 하나라도 확인 필요면 끝 코드 1.
# 읽기만 한다(파일·컨테이너·타이머를 바꾸지 않는다). 서버에서: ~/MSG/deploy/check.sh
# 기준값은 환경변수로 바꾼다: DISK_WARN_PERCENT(기본 85), BACKUP_MAX_HOURS(기본 26), BACKUP_LOG(기본 ~/msg-backup.log)
set -uo pipefail

cd "$(dirname "$0")"

DISK_WARN_PERCENT="${DISK_WARN_PERCENT:-85}"
BACKUP_MAX_HOURS="${BACKUP_MAX_HOURS:-26}"
BACKUP_LOG="${BACKUP_LOG:-$HOME/msg-backup.log}"
now=$(date +%s)
problems=0

ok() { echo "[정상]      $1"; }
warn() {
	echo "[확인 필요] $1"
	problems=$((problems + 1))
}

hours_since() { echo $(((now - $1) / 3600)); }

# 1. 디스크 사용률
used=$(df -P / 2> /dev/null | awk 'NR == 2 { gsub("%", "", $5); print $5 }')
if [ -z "$used" ]; then
	warn "디스크: df -h / 를 읽지 못했어요"
elif [ "$used" -ge "$DISK_WARN_PERCENT" ]; then
	warn "디스크: / 사용률 ${used}% (기준 ${DISK_WARN_PERCENT}% 이상). 백업·도커 이미지를 확인해요(docker image prune)"
else
	ok "디스크: / 사용률 ${used}%"
fi

# 2. 최근 백업 파일 (backup.sh는 검사를 마친 파일만 .part에서 이름을 바꿔 남긴다)
check_backup() {
	local label=$1 pattern=$2 newest size mtime age
	newest=$(ls -1t backups/$pattern 2> /dev/null | head -n 1)
	if [ -z "$newest" ]; then
		warn "백업($label): deploy/backups/에 $pattern 파일이 없어요"
		return
	fi
	size=$(stat -c %s "$newest")
	mtime=$(stat -c %Y "$newest")
	age=$(hours_since "$mtime")
	if [ "$size" -eq 0 ]; then
		warn "백업($label): 가장 최근 $(basename "$newest")가 0바이트예요"
	elif [ "$age" -ge "$BACKUP_MAX_HOURS" ]; then
		warn "백업($label): 가장 최근 $(basename "$newest")가 ${age}시간 전이에요(기준 ${BACKUP_MAX_HOURS}시간). crontab과 $BACKUP_LOG 를 확인해요"
	else
		ok "백업($label): $(basename "$newest") $(du -h "$newest" | cut -f1), ${age}시간 전"
	fi
}
check_backup DB 'db-*.dump'
check_backup 업로드 'uploads-*.tar.gz'
if ls backups/*.part > /dev/null 2>&1; then
	warn "백업: 만들다 남은 .part 파일이 있어요(지금 백업 중이 아니라면 실패한 흔적이에요)"
fi

# 3. 백업 로그의 마지막 "백업 완료"
if [ ! -r "$BACKUP_LOG" ]; then
	warn "백업 로그: $BACKUP_LOG 를 읽지 못했어요"
else
	last=$(grep '백업 완료' "$BACKUP_LOG" | tail -n 1)
	if [ -z "$last" ]; then
		warn "백업 로그: \"백업 완료\" 줄이 없어요"
	else
		logged=$(date -d "$(echo "$last" | cut -c1-19)" +%s 2> /dev/null || echo 0)
		if [ "$logged" -eq 0 ] || [ "$(hours_since "$logged")" -ge "$BACKUP_MAX_HOURS" ]; then
			warn "백업 로그: 마지막 완료가 오래됐어요 → $last"
		else
			ok "백업 로그: $last"
		fi
	fi
fi

# 4. 자동 배포 타이머와 마지막 실행 결과
timer=$(systemctl is-active msg-auto-deploy.timer 2> /dev/null)
if [ "$timer" = active ]; then
	ok "자동 배포: msg-auto-deploy.timer 켜짐"
else
	warn "자동 배포: msg-auto-deploy.timer가 ${timer:-알 수 없음} 상태예요(켜기: sudo systemctl start msg-auto-deploy.timer)"
fi
if systemctl is-failed --quiet msg-auto-deploy.service 2> /dev/null; then
	warn "자동 배포: 마지막 실행이 실패했어요(journalctl -u msg-auto-deploy -n 50)"
fi

# 5. 실패한 이미지 표시 (auto-deploy.sh가 띄우지 못해 되돌린 태그)
if [ -f .auto-deploy-failed ]; then
	warn "자동 배포: 띄우지 못해 되돌린 이미지가 있어요 → $(cat .auto-deploy-failed) (같은 이미지로 다시 하려면 이 파일을 지워요)"
else
	ok "자동 배포: 되돌린 이미지 없음(.auto-deploy-failed 없음)"
fi

# 6. .env의 BACKEND_IMAGE와 실제 백엔드 컨테이너 이미지, 재시작·메모리 초과
want=$(sed -n 's/^BACKEND_IMAGE=//p' .env 2> /dev/null | tail -n 1)
container=$(docker compose ps -q backend 2> /dev/null | head -n 1)
if [ -z "$container" ]; then
	warn "백엔드: 컨테이너를 찾지 못했어요(docker compose ps)"
else
	read -r image status restarts oom <<< "$(docker inspect --format '{{.Config.Image}} {{.State.Status}} {{.RestartCount}} {{.State.OOMKilled}}' "$container" 2> /dev/null)"
	if [ -z "$want" ]; then
		warn "백엔드 이미지: .env에 BACKEND_IMAGE가 없어요(지금 $image)"
	elif [ "$image" != "$want" ]; then
		warn "백엔드 이미지: .env는 $want 인데 실제는 $image 예요"
	else
		ok "백엔드 이미지: $image"
	fi
	if [ "$status" != running ]; then
		warn "백엔드 상태: $status (docker compose logs --tail=100 backend)"
	elif [ "${restarts:-0}" -gt 0 ] || [ "$oom" = true ]; then
		warn "백엔드 상태: 다시 시작 ${restarts}번, 메모리 초과로 종료(OOMKilled) $oom"
	else
		ok "백엔드 상태: 실행 중, 다시 시작 0번, OOMKilled 없음"
	fi
fi

# 7. 스왑 (2GB 서버라 꺼져 있으면 메모리가 모자랄 때 컨테이너가 죽는다)
swaps=$(swapon --show=NAME,SIZE --noheadings 2> /dev/null)
if [ -n "$swaps" ]; then
	ok "스왑: $(echo "$swaps" | tr -s ' ' | paste -sd ',' -)"
else
	warn "스왑: 켜진 스왑이 없어요(docs/deploy.md \"처음 띄우기\"의 swapfile)"
fi

echo
if [ "$problems" -eq 0 ]; then
	echo "모두 정상이에요."
else
	echo "확인 필요 ${problems}개."
	exit 1
fi
