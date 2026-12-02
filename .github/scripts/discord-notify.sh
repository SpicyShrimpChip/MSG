#!/usr/bin/env bash
# GitHub Actions에서 Discord 채널로 글 하나를 보낸다. 쓰는 법: DISCORD_WEBHOOK=<주소> discord-notify.sh "<내용>"
# 웹훅 주소는 레포 시크릿(DISCORD_PRODUCTION_WEBHOOK·DISCORD_UPTIME_WEBHOOK)으로만 받는다. 비어 있으면 보내지 않고 넘어간다
# (시크릿을 넣기 전이나 포크에서 돌아도 워크플로가 깨지지 않게).
# 커밋 제목 같은 글이 섞여도 @everyone·@here·역할 멘션이 울리지 않게 allowed_mentions를 비운다
set -euo pipefail

content="${1:?보낼 내용이 없어요}"
if [ -z "${DISCORD_WEBHOOK:-}" ]; then
  echo "Discord 웹훅 시크릿이 없어 알림을 건너뛰어요."
  exit 0
fi

# Discord 메시지 한 개는 2000자까지
payload=$(jq -n --arg content "${content:0:1900}" '{content: $content, allowed_mentions: {parse: []}}')
status=$(curl -sS -m 15 -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' -d "$payload" "$DISCORD_WEBHOOK")
if [ "$status" != 204 ] && [ "$status" != 200 ]; then
  # 주소가 로그에 남지 않게 상태 코드만 적는다
  echo "Discord 알림 실패: HTTP $status" >&2
  exit 1
fi
echo "Discord로 알렸어요."
