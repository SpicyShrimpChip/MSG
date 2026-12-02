#!/usr/bin/env bash
# GitHub Actions에서 Discord 채널로 카드(임베드) 하나를 보낸다.
# 쓰는 법: DISCORD_WEBHOOK=<주소> discord-notify.sh --title "제목" --color green|red|gray [--url 주소] [--footer 글] "본문"
# 웹훅 주소는 레포 시크릿(DISCORD_PRODUCTION_WEBHOOK·DISCORD_UPTIME_WEBHOOK)으로만 받는다. 비어 있으면 보내지 않고 넘어간다
# (시크릿을 넣기 전이나 포크에서 돌아도 워크플로가 깨지지 않게).
# 커밋 제목 같은 글이 섞여도 @everyone·@here·역할 멘션이 울리지 않게 allowed_mentions를 비운다
set -euo pipefail

title="" color="gray" url="" footer=""
while [ $# -gt 1 ]; do
  case "$1" in
    --title) title="$2"; shift 2 ;;
    --color) color="$2"; shift 2 ;;
    --url) url="$2"; shift 2 ;;
    --footer) footer="$2"; shift 2 ;;
    *) break ;;
  esac
done
description="${1:-}"
if [ -z "$title" ]; then
  echo "제목(--title)이 없어요" >&2
  exit 2
fi
if [ -z "${DISCORD_WEBHOOK:-}" ]; then
  echo "Discord 웹훅 시크릿이 없어 알림을 건너뛰어요."
  exit 0
fi

# 왼쪽 색 줄: 성공·복구 초록, 실패·장애 빨강, 시험·안내 회색
case "$color" in
  green) color_value=3055683 ;;
  red) color_value=13574702 ;;
  *) color_value=7239297 ;;
esac

# 임베드 제목은 256자, 본문은 4096자까지
payload=$(jq -n \
  --arg title "${title:0:250}" \
  --arg description "${description:0:4000}" \
  --arg url "$url" \
  --arg footer "$footer" \
  --argjson color "$color_value" \
  --arg timestamp "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
  '{allowed_mentions: {parse: []},
    embeds: [{title: $title, description: $description, color: $color, timestamp: $timestamp}
      + (if $url == "" then {} else {url: $url} end)
      + (if $footer == "" then {} else {footer: {text: $footer}} end)]}')
status=$(curl -sS -m 15 -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' -d "$payload" "$DISCORD_WEBHOOK")
if [ "$status" != 204 ] && [ "$status" != 200 ]; then
  # 주소가 로그에 남지 않게 상태 코드만 적는다
  echo "Discord 알림 실패: HTTP $status" >&2
  exit 1
fi
echo "Discord로 알렸어요."
