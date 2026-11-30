#!/usr/bin/env bash
# DB와 업로드한 학습 자료 파일을 deploy/backups/에 남기고, KEEP_DAYS(기본 7일)가 지난 백업은 지운다.
# 서버에서 매일 실행한다(crontab -e):
# 서버 시계는 UTC라 19시 = 한국 새벽 4시
#   0 19 * * * /home/ubuntu/MSG/deploy/backup.sh >> /home/ubuntu/msg-backup.log 2>&1
# 백업에도 개인정보가 있다. 서버 밖으로 옮기지 않고, 탈퇴한 사용자의 정보도 KEEP_DAYS 안에 백업과 함께 지워진다(처리방침 5번).
# 성공할 때마다 BACKUP_PING_URL(선택)을 불러, 백업이 하루 빠지면 바깥 확인 서비스가 알려 주게 할 수 있다(docs/deploy.md "백업과 복원").
# 복원 방법은 docs/deploy.md "백업과 복원".
set -euo pipefail

cd "$(dirname "$0")"
umask 077
KEEP_DAYS="${KEEP_DAYS:-7}"
mkdir -p backups

stamp="$(date +%F-%H%M)"
db="backups/db-$stamp.dump"
uploads="backups/uploads-$stamp.tar.gz"

# 끝까지 만들고 확인한 백업만 남긴다. .part로 쓰다가 중간에 실패하면 지워서, 잘린 파일이 정상 백업처럼 남지 않게 한다
trap 'rm -f "$db.part" "$uploads.part"' EXIT

docker compose exec -T db pg_dump -U postgres --format=custom msg > "$db.part"
# 덤프의 목차를 끝까지 읽을 수 있는지 확인한다(잘리거나 비면 실패)
docker compose exec -T db pg_restore --list < "$db.part" > /dev/null

# 백엔드 컨테이너가 내려가 있어도 되도록 업로드 볼륨만 붙인 임시 컨테이너로 묶는다
docker compose run --rm --no-deps -T --entrypoint tar backend -C /data/uploads -czf - . > "$uploads.part"
gzip -t "$uploads.part"

mv "$db.part" "$db"
mv "$uploads.part" "$uploads"

# KEEP_DAYS일이 된 백업을 지운다(매일 같은 시각에 돌아 몇 초 차이로 하루치가 더 남지 않게 1시간 여유를 둔다).
# 새 백업이 실패하면 여기까지 오지 않아 옛 백업은 지우지 않는다
find backups -type f \( -name 'db-*.dump' -o -name 'uploads-*.tar.gz' \) -mmin +$((KEEP_DAYS * 1440 - 60)) -delete
echo "$(date '+%F %T') 백업 완료: $(basename "$db") $(du -h "$db" | cut -f1), $(basename "$uploads") $(du -h "$uploads" | cut -f1)"

if [ -n "${BACKUP_PING_URL:-}" ]; then
	curl -fsS -m 10 --retry 3 -o /dev/null "$BACKUP_PING_URL" || echo "백업은 끝났지만 BACKUP_PING_URL을 부르지 못했어요." >&2
fi
