#!/usr/bin/env bash
# 운영에 내보내기: production 브랜치를 main까지 빨리 감고, 운영이 새 버전으로 바뀌었는지까지 확인한다.
# 쓰는 법(레포 어디서든): tools/release.sh          확인 → 물어본 뒤 내보내기 → 운영 확인
#                        tools/release.sh --check  확인만 하고 내보내지 않는다
# 필요한 것: git, gh(로그인된 상태), curl. 판단이 필요한 확인(제출 자료·큰 변경)은 /pre-merge-check release가 맡는다.
# 배포 자체는 서버(deploy/auto-deploy.sh)와 Vercel이 한다. 흐름은 docs/deploy.md "운영에 내보내기"
set -euo pipefail

REPO=SpicyShrimpChip/MSG
SITE_URL=https://mystudyguide.dev
IMAGE=ghcr.io/spicyshrimpchip/msg-backend
WAIT_MINUTES=20

check_only=false
case "${1:-}" in
  --check) check_only=true ;;
  "") ;;
  *) echo "쓰는 법: tools/release.sh [--check]" >&2; exit 2 ;;
esac

cd "$(git rev-parse --show-toplevel)"
problems=0
ok() { echo "  정상      $*"; }
warn() { echo "  확인 필요 $*"; problems=$((problems + 1)); }

git fetch -q origin main production
main=$(git rev-parse origin/main)
prod=$(git rev-parse origin/production)

echo "== 나갈 커밋 (production ${prod:0:7} → main ${main:0:7})"
if [ "$main" = "$prod" ]; then
  echo "  내보낼 것이 없어요. 운영이 이미 main과 같아요."
  exit 0
fi
if ! git merge-base --is-ancestor "$prod" "$main"; then
  echo "  production이 main의 조상이 아니라 빨리 감기가 안 돼요. production에 main에 없는 커밋이 있는지 보세요." >&2
  exit 1
fi
git log --oneline "$prod..$main" | sed 's/^/  /'

# 프론트·백엔드 CI는 그 폴더가 바뀐 main 푸시에서만 돈다(paths 필터). 그래서 main 끝 커밋이 아니라
# 각 폴더를 마지막으로 바꾼 main 커밋의 CI를 본다. 이번에 그 폴더가 안 바뀌었으면 운영에 이미 있는 것이라 볼 필요가 없다
echo "== CI (이번에 바뀐 쪽만)"
check_ci() {
  local label="$1" workflow="$2" dir="$3"
  if [ -z "$(git diff --name-only "$prod" "$main" -- "$dir" ".github/workflows/$workflow" | head -n 1)" ]; then
    ok "$label: 이번에 바뀐 것 없음"
    return
  fi
  local commit result
  commit=$(git log -1 --format=%H "$main" -- "$dir" ".github/workflows/$workflow")
  result=$(gh run list -R "$REPO" --workflow "$workflow" --branch main --commit "$commit" \
    --json status,conclusion --jq '.[0] | "\(.status)|\(.conclusion)"')
  case "$result" in
    "completed|success") ok "$label (${commit:0:7})" ;;
    "") warn "$label: ${commit:0:7}의 CI가 아직 없어요(시작 전일 수 있어요)" ;;
    completed*) warn "$label (${commit:0:7}): ${result#*|}" ;;
    *) warn "$label (${commit:0:7}): 아직 도는 중" ;;
  esac
}
check_ci "Frontend CI" frontend-ci.yml frontend
check_ci "Backend CI" backend-ci.yml backend

# GHCR에 그 태그의 이미지가 실제로 있는지(공개 이미지라 익명 토큰으로 본다).
# CI가 성공해도 이미지 올리기 단계를 건너뛰었으면 없을 수 있어, CI 결과만 믿지 않는다
image_exists() {
  local repo="${IMAGE#ghcr.io/}" tag="$1" token
  token=$(curl -fsS -m 15 "https://ghcr.io/token?scope=repository:$repo:pull" |
    sed -n 's/.*"token":"\([^"]*\)".*/\1/p') || return 1
  [ -n "$token" ] || return 1
  curl -fsS -m 15 -o /dev/null -I -H "Authorization: Bearer $token" \
    -H "Accept: application/vnd.oci.image.index.v1+json,application/vnd.oci.image.manifest.v1+json,application/vnd.docker.distribution.manifest.list.v2+json,application/vnd.docker.distribution.manifest.v2+json" \
    "https://ghcr.io/v2/$repo/manifests/$tag" 2>/dev/null
}

# 지금 운영 백엔드가 응답하는 이미지(응답 헤더 X-Backend-Version). 못 읽으면 빈 값
running_image() {
  curl -sS -m 15 -D - -o /dev/null "$SITE_URL/api/notices" 2>/dev/null | tr -d '\r' |
    sed -n 's/^[Xx]-[Bb]ackend-[Vv]ersion: //p' | tail -n 1 || true
}

# 서버(deploy/auto-deploy.sh)는 main 끝이 아니라 backend 폴더를 마지막으로 바꾼 커밋의 이미지를 띄운다.
# git 차이가 아니라 운영이 실제로 쓰는 이미지와 비교한다(앞선 내보내기에서 이미지가 없어 서버가 옛 백엔드에 머문 경우도 잡게)
echo "== 백엔드"
backend_commit=$(git log -1 --format=%H "$main" -- backend)
want_image="$IMAGE:sha-${backend_commit:0:7}"
running=$(running_image)
if [ "$running" = "$want_image" ]; then
  ok "백엔드 변경 없음(운영 이미지 ${want_image##*:} 그대로)"
else
  echo "  배포될 이미지: $want_image (지금 운영: ${running:-응답 없음})"
  image_run=$(gh run list -R "$REPO" --workflow backend-ci.yml --commit "$backend_commit" \
    --json status,conclusion --jq '.[0] | "\(.status)|\(.conclusion)"')
  case "$image_run" in
    "completed|success") ;;
    "") warn "그 커밋의 Backend CI가 없어요" ;;
    *) warn "그 커밋의 Backend CI: ${image_run/|/ }" ;;
  esac
  if image_exists "sha-${backend_commit:0:7}"; then
    ok "GHCR에 이미지가 있어요"
  else
    warn "GHCR에 ${want_image##*:} 이미지가 없어요. 서버는 이 이미지를 기다리며 옛 백엔드를 계속 써요(backend 폴더를 바꾼 커밋이 main에 들어가 이미지가 새로 올라가면 풀려요)"
  fi
fi

echo "== DB 마이그레이션"
migrations=$(git diff --name-only "$prod" "$main" -- backend/src/main/resources/db)
if [ -z "$migrations" ]; then
  ok "없음"
else
  echo "$migrations" | sed 's/^/  /'
  warn "마이그레이션이 있어요. 서버에서 ./backup.sh로 직전 백업을 만들었는지 확인하세요(되돌리기는 docs/deploy.md \"되돌리기\")"
fi

if $check_only; then
  echo "== 확인만 했어요(확인 필요 ${problems}개). 내보내려면 --check 없이 다시 실행하세요."
  exit 0
fi

echo
if [ "$problems" -gt 0 ]; then
  echo "확인 필요가 ${problems}개 있어요."
fi
read -r -p "운영에 내보낼까요? (y/N) " answer
if [ "$answer" != y ] && [ "$answer" != Y ]; then
  echo "내보내지 않았어요."
  exit 0
fi

# 푸시 전에 있던 Vercel 배포를 적어 두고, 푸시 뒤 새로 생긴 것(운영 배포)이 끝나기를 기다린다
vercel_before=$(gh api "repos/$REPO/commits/$main/statuses" --jq '[.[] | select(.context == "Vercel") | .target_url] | unique | .[]')

git push origin "$main:refs/heads/production"
echo "== 내보냈어요. 운영이 바뀌기를 기다려요(최대 ${WAIT_MINUTES}분)"

frontend_done=false
backend_done=false
for i in $(seq 1 $((WAIT_MINUTES * 4))); do
  if ! $frontend_done; then
    new_url=$(gh api "repos/$REPO/commits/$main/statuses" \
      --jq '[.[] | select(.context == "Vercel" and .state == "success") | .target_url] | unique | .[]' |
      grep -vxF -f <(printf '%s\n' "$vercel_before") | head -n 1 || true)
    if [ -n "$new_url" ]; then
      frontend_done=true
      echo "  정상      화면(Vercel 운영 배포 끝): $new_url"
    fi
  fi
  if ! $backend_done; then
    have=$(curl -sS -m 15 -D - -o /dev/null "$SITE_URL/api/notices" 2>/dev/null | tr -d '\r' |
      sed -n 's/^[Xx]-[Bb]ackend-[Vv]ersion: //p' | tail -n 1 || true)
    if [ "$have" = "$want_image" ]; then
      backend_done=true
      echo "  정상      백엔드: $have"
    fi
  fi
  if $frontend_done && $backend_done; then
    echo "== 운영이 main ${main:0:7}으로 바뀌었어요. Actions의 Verify production도 같은 것을 확인해요."
    exit 0
  fi
  sleep 15
done

$frontend_done || echo "  확인 필요 화면: ${WAIT_MINUTES}분 안에 Vercel 운영 배포가 끝나지 않았어요(Vercel 대시보드 확인)" >&2
$backend_done || echo "  확인 필요 백엔드: 지금 ${have:-응답 없음}, 기대 $want_image. 서버에서 journalctl -u msg-auto-deploy -n 30 --no-pager" >&2
exit 1
