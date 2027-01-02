> **종료 안내:** 대회가 끝나 Vercel·EC2·Cloudflare 구성은 모두 종료했습니다. 이 문서는 운영 당시 구성을 남긴 기록입니다.

# 프론트 배포 (Vercel)

프론트(`frontend/`)는 Vercel에 올리고, `/api` 요청은 Vercel이 EC2의 백엔드로 넘긴다(아래 "백엔드 배포"). 실제 서버 모드라 가입·로그인하면 내 데이터를 쓰고, 로그인하지 않으면 체험 모드로 예시 데이터(`src/mocks/`)를 볼 수 있다.

## 지금 연결 상태

- 운영 주소: https://mystudyguide.dev/ (실제 서버 모드). 도메인은 Cloudflare에서 샀고 DNS도 Cloudflare다(Vercel이 알려 준 CNAME `@`·`www`, 회색 구름 "DNS only"). Vercel Domains에서 `www`와 옛 주소 `lms-seven-tawny.vercel.app`은 이 주소로 308 넘긴다(옛 링크가 깨지지 않게 지우지 않는다)
- 주소를 바꿀 때는 넘기기를 맨 마지막에 건다: 새 도메인이 Valid가 되고 → 카카오·구글 콘솔에 새 콜백 주소를 **추가**하고(옛 주소는 남긴다) → 서버 `backend.env`의 `FRONTEND_BASE_URL`·`*_REDIRECT_URI`·`CORS_ALLOWED_ORIGINS`를 바꾸고 백엔드를 다시 띄우고 → Turnstile 위젯 호스트에 새 주소를 넣은 뒤. 먼저 넘기면 로그인 중 쿠키와 콜백 주소가 어긋난다
- 운영 주소는 **`production` 브랜치**를 배포한다(Settings → Environments → Production → Branch Tracking). main 머지와 PR은 미리보기 주소만 만든다(PR 화면에 Vercel 봇이 링크를 단다). 운영에 반영하는 법은 아래 "운영에 내보내기"
- 미리보기도 같은 운영 백엔드(운영 DB)에 붙는다. 미리보기에서는 테스트 계정으로만 확인한다
- 체험 모드의 퀴즈 결과·자료 목록 변경은 보는 사람 브라우저(localStorage)에만 남는다
- **주의:** 무료 플랜은 조직의 비공개 레포를 배포하지 못한다. 레포를 다시 비공개로 바꾸면 자동 배포가 멈춘다

## 빌드 설정 (다시 연결할 때)

| 항목                       | 값                                                                   |
| -------------------------- | -------------------------------------------------------------------- |
| Root Directory             | `frontend`                                                           |
| Framework Preset           | Vite (자동으로 잡힌다)                                               |
| Install Command            | `npm ci`                                                             |
| Build Command              | `npm run build`                                                      |
| Output Directory           | `dist`                                                               |
| Node.js Version (Settings) | 24.x (CI와 같게)                                                     |
| 환경변수 `VITE_USE_MOCK`   | `false` (Production·Preview 모두)                                    |
| 환경변수 `HUSKY`           | `0` (설치할 때 커밋 훅을 설치하지 않게. 배포 서버에는 `.git`이 없다) |

- `.env.development`는 개발 서버에서만 읽힌다. 배포 빌드에는 쓰이지 않으므로 `VITE_USE_MOCK`은 Vercel 환경변수로 정한다. `true`면 서버를 부르지 않는 목업 모드로 빌드된다. `/api` 넘기기에 쓰는 `BACKEND_URL`·`ORIGIN_SECRET`은 아래 `vercel.json` 절.
- 비밀값(API 키 등)은 프론트 환경변수에 넣지 않는다. `VITE_`로 시작하는 값은 빌드 결과에 그대로 들어가 누구나 볼 수 있다.

## `frontend/vercel.json`

React Router로 화면을 나누기 때문에 `/analysis`처럼 바로 들어오거나 새로고침한 주소도 `index.html`을 돌려줘야 한다(없으면 Vercel이 404를 낸다). 실제 파일(`/assets/...`)이 있으면 그 파일이 먼저 나가고, 없을 때만 `index.html`로 넘긴다.

`/assets/...`는 Vite가 파일 이름에 내용 해시를 붙인 결과물이라 1년 동안 다시 받지 않게(`Cache-Control: public, max-age=31536000, immutable`) 하고, `index.html`에는 이 규칙을 걸지 않아 배포하면 바로 새 파일 이름을 읽는다. `public/`의 파일(`favicon.svg` 등)은 이름이 바뀌지 않으므로 `assets` 밖에 둔다.

보안 헤더도 이 파일에 있다(`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy` 등). CSP(`Content-Security-Policy`)는 강제라 목록에 없는 외부 주소·스크립트는 브라우저가 막는다. 새 외부 주소를 쓰면 여기에 더하고, 미리보기 콘솔에 위반이 없는지 본다. `script-src`의 `'wasm-unsafe-eval'`은 대화 가져오기의 러스트 WebAssembly를 돌리는 데 필요하다(빼면 파일을 읽지 못한다. 일반 `eval`은 계속 막힌다). `index.html`의 인라인 스크립트(다크 모드 먼저 적용)는 sha256 해시로 허용하므로, 고치면 해시도 바꿔야 하고 CI `npm run check:csp`가 어긋남을 잡는다(출력된 해시로 고친다). zod가 `eval` 지원 여부를 한 번 확인하며 남기는 콘솔 위반은 무해하다. 레포에는 GitHub Secret scanning·Push protection이 켜져 있어 비밀값이 든 커밋은 푸시 때 막힌다. 의존성 취약점은 Dependabot 알림으로 알고, 고치는 PR은 Renovate가 만든다(`.github/renovate.json5`). 백엔드 Gradle 의존성은 GitHub이 스스로 읽지 못해 main 머지 때 Backend CI의 `dependency-submission` job이 목록을 등록한다.

**`/api` 넘기기:** `routes`가 `/api/...` 요청을 Vercel 환경변수 `BACKEND_URL`(예: `https://3-25-10-20.sslip.io`)로 넘기면서 `x-origin-secret` 헤더에 환경변수 `ORIGIN_SECRET`을 넣는다(`set`이라 브라우저가 같은 이름의 헤더를 보내도 덮어쓴다). 백엔드 앞의 Caddy는 이 헤더가 맞는 요청만 받는다(아래 "Vercel을 거친 요청만 받기"). 화면 주소는 `rewrites`가 `/api/` 밖만 `index.html`로 돌려준다. 주소가 환경변수라 서버를 옮겨도 `vercel.json`은 고치지 않는다.

**백엔드를 배포한 뒤**: Vercel 환경변수 `BACKEND_URL`·`ORIGIN_SECRET`(Sensitive)을 넣고, `VITE_USE_MOCK`을 `false`로 바꾼 뒤 다시 배포한다. 두 값이 없는 배포에서 `/api`를 부르면 백엔드에 닿지 않는다. 회원가입 자동 가입 방지를 켜려면 Vercel에 `VITE_TURNSTILE_SITE_KEY`(공개 사이트 키), 백엔드에 `TURNSTILE_SECRET_KEY`(비밀 키)를 **같이** 넣는다. 한쪽만 넣으면 가입이 막히거나(백엔드만) 확인 없이 가입된다(프론트만). 키는 Cloudflare 대시보드 Turnstile에서 운영 도메인으로 만든다. 사용자 테스트 동안만 `VITE_FEEDBACK_URL`(의견·오류 신고 구글 폼 주소, 공개 값, Production·Preview)을 넣으면 넓은 화면 오른쪽 아래·좁은 화면 상단바 단추, 푸터, 오류 화면에 신고 링크가 붙고, 테스트가 끝나면 지우고 다시 배포한다. 같은 출처로 요청하므로 로그인 쿠키·CORS 설정이 단순해진다(`frontend/CLAUDE.md` "백엔드 연동").

- `BACKEND_URL`은 EC2 탄력적 IP의 sslip.io 주소다(아래 "백엔드 배포" 3단계). 사용자에게는 보이지 않는다.
- 두 환경변수는 Production과 Preview에 같은 값으로 넣는다(PR 미리보기에서도 실제 API를 확인할 수 있게).
- Vercel은 외부 백엔드의 **첫 응답을 120초까지만** 기다린다. 그래서 AI를 기다리는 요청(퀴즈·자료)의 서버 시간 예산은 100초, 프론트 timeout은 115초다(#197). 학습 분석은 백그라운드에서 돌아 이 한도에 걸리지 않는다. 프록시가 낸 504는 화면이 시간 초과와 같게 다뤄 결과를 다시 확인한다.

# 백엔드 배포 (AWS EC2, 11/23 확정)

## 구성

```
브라우저 ──▶ Vercel (mystudyguide.dev: 화면 + /api rewrite)
                │ HTTPS
                ▼
           EC2 한 대 (AWS 시드니 ap-southeast-2, t3.small 2GB)
           └ Docker Compose (deploy/compose.yaml)
               caddy  :80·443  자동 HTTPS(sslip.io 주소), /api만 넘김, 그 밖은 404
               backend :8080   GHCR 이미지(backend/Dockerfile), prod 프로필
               db      :5432   PostgreSQL 16 + pgvector (밖으로 열지 않음)
```

- **주소는 Vercel 하나.** 브라우저는 같은 출처로 `/api`를 부르므로 로그인 쿠키(SameSite=Strict)·CORS가 단순하다.
- **RDS·S3는 쓰지 않는다.** DB·업로드 파일은 도커 볼륨(`pgdata`·`uploads`)에 두고 매일 백업한다. 비용과 설정을 줄이려는 선택이다.
- **시드니 리전:** AWS 무료 플랜은 가입 때 정해진 리전 하나만 열린다. 한국에서 요청마다 0.1~0.15초쯤 더 걸린다. 처리방침 7·8번에 적었다.
- **이미지:** (서비스를 종료해 지금은 꺼 두었다. 레포 변수 `PUBLISH_IMAGE`를 `true`로 두면 다시 올린다) main에 백엔드 변경이 머지되면 CI(`backend-ci.yml`의 `docker-publish`)가 테스트 통과 뒤 `ghcr.io/spicyshrimpchip/msg-backend:latest`와 `:sha-<7자리>`로 올린다. 이미지에 넣는 jar는 `build-and-test`가 테스트한 것을 그대로 쓴다(`backend/Dockerfile`의 `prebuilt` 대상, 이미지 안에서 다시 컴파일하지 않음). 로컬 `docker build`와 PR의 이미지 확인은 소스에서 jar를 만드는 기본 대상(`runtime`)이다. 서버에서는 빌드하지 않는다(2GB에서 Gradle 빌드와 DB를 같이 돌리면 메모리가 모자랄 수 있다).

## 처음 띄우기

AWS 콘솔 작업·비밀값 입력은 사람이 한다. 순서대로 하면 30분쯤 걸린다.

1. **EC2 만들기** (리전: 아시아 태평양(시드니))
   - AMI: Ubuntu Server 24.04 LTS (x86_64). 이미지가 x86용이라 Graviton(t4g)은 고르지 않는다
   - 인스턴스 유형: `t3.small`(2GB). 스토리지: gp3 20GB
   - 키 페어: 새로 만들어 내려받은 `.pem`은 커밋·공유하지 않는다
   - 보안 그룹: SSH(22)는 **내 IP만**, HTTP(80)·HTTPS(443)는 모든 곳. 80은 인증서 발급에 필요하다
2. **탄력적 IP** 할당 → 인스턴스에 연결. 인스턴스를 지워도 탄력적 IP는 남아 요금이 나오므로 같이 해제한다
3. **백엔드 주소:** 탄력적 IP가 `3.25.10.20`이면 `3-25-10-20.sslip.io` (sslip.io는 주소 이름을 IP로 바로 풀어 주는 무료 DNS)
4. **서버 준비** (SSH 접속 뒤)
   ```bash
   sudo apt update && sudo apt install -y docker.io docker-compose-v2 git
   sudo usermod -aG docker ubuntu && exit   # 다시 접속하면 sudo 없이 docker를 쓴다
   # 메모리 2GB라 스왑 2GB를 둔다
   sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
   echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
   git clone https://github.com/SpicyShrimpChip/MSG.git && cd MSG/deploy
   ```
5. **비밀값** (값은 채팅·문서·커밋에 남기지 않는다)
   ```bash
   cp env.example .env && cp backend.env.example backend.env && chmod 600 .env backend.env
   nano .env          # BACKEND_HOST, ORIGIN_SECRET(openssl rand -hex 32), DB 비밀번호 3개
   nano backend.env   # JWT_SECRET, AI 키·모델, TURNSTILE_SECRET_KEY, REJOIN_HASH_SECRET, KAKAO_*, GOOGLE_*
   ```
6. **이미지 받을 권한:** CI가 처음 올린 패키지는 비공개다. GitHub 조직 → Packages → `msg-backend` → Package settings → Change visibility → **Public**(공개 레포라 코드와 같은 수준, 이미지에 비밀값 없음). 비공개로 두려면 서버에서 `docker login ghcr.io`(패키지 읽기 권한만 있는 토큰)
7. **띄우기:** `./deploy.sh` → "백엔드가 응답해요"가 나오면 바깥에서 확인: `curl https://<BACKEND_HOST>/api/notices`는 **404**(비밀 헤더가 없어서)가 맞고, `curl -H "X-Origin-Secret: <ORIGIN_SECRET>" https://<BACKEND_HOST>/api/notices`는 공지 목록이 온다. 비밀 값을 넣은 명령은 서버 안에서만 치고, 값은 괄호 안에서만 읽는다: `( set -a; . ./.env; curl -s -H "X-Origin-Secret: $ORIGIN_SECRET" https://$BACKEND_HOST/api/notices )`. 괄호 없이 `.env`를 읽으면 값이 쉘에 남아, 나중에 `.env`를 바꿔도 `docker compose`가 쉘에 남은 옛 값을 쓴다(컨테이너가 다시 만들어지지 않는다)
8. **자동 배포 켜기:** `sudo cp ~/MSG/deploy/systemd/msg-auto-deploy.* /etc/systemd/system/ && sudo systemctl daemon-reload && sudo systemctl enable --now msg-auto-deploy.timer`. 서버 레포는 `production` 브랜치에 둔다(아래 "운영에 내보내기")
9. **백업 예약:** `crontab -e`에 `0 19 * * * /home/ubuntu/MSG/deploy/backup.sh >> /home/ubuntu/msg-backup.log 2>&1`(서버 시계는 UTC라 19시 = 한국 새벽 4시). 디스크 스냅샷은 아래 "백업과 복원"
10. **Vercel 연결:** Vercel 환경변수 `BACKEND_URL=https://<BACKEND_HOST>`, `ORIGIN_SECRET`(서버 `.env`와 같은 값, Sensitive), `VITE_USE_MOCK=false`, `VITE_TURNSTILE_SITE_KEY`, Cloudflare Turnstile 위젯 호스트에 운영 주소 확인 → 다시 배포
11. 아래 **배포 뒤 점검표**

## 운영에 내보내기

main 머지는 운영을 바꾸지 않는다. 사람이 정한 때에 `production`을 main까지 빨리 감는 것이 내보내기다(내보내기 전 `/pre-merge-check release`). 테스트·제출 기간에는 정한 시간에 하루 한 번 정도로 묶는다.

```bash
tools/release.sh          # 확인 → 물어본 뒤 내보내기 → 운영이 바뀔 때까지 확인
tools/release.sh --check  # 확인만
```

- 스크립트가 보는 것: 나갈 커밋, main 마지막 커밋의 CI, 운영이 쓰는 백엔드 이미지가 배포될 이미지(`sha-<앞 7자리>`)와 다르면 그 이미지가 GHCR에 실제로 있는지(CI가 성공해도 이미지 올리기를 건너뛸 수 있어 CI 결과만 보지 않는다), DB 마이그레이션 여부(있으면 직전 백업 확인). 내보낸 뒤 Vercel 운영 배포가 끝나고 운영 `/api` 응답의 `X-Backend-Version`이 기대한 이미지가 될 때까지 20분 기다린다. 필요한 것은 git·gh(로그인)·curl이다.
- 손으로 할 때는 `git fetch && git push origin origin/main:production`과 같다.
- 내보낸 뒤 서버 설정(`backend.env`)에 새 값이 필요한 기능은 그 값이 운영 주소 기준인지도 본다(예: 소셜 로그인 Redirect URI가 `localhost`면 운영 로그인이 실패한다).

- 빨리 감기만 되고, 보호 규칙("production protection")이 강제 푸시와 삭제를 막는다.
- **프론트:** Vercel이 production 브랜치를 배포한다(1분 안팎).
- **백엔드:** 서버의 `deploy/auto-deploy.sh`(systemd 타이머 `msg-auto-deploy`, 1분마다)가 production이 바뀐 것을 보고, production의 마지막 백엔드 변경 커밋 이미지(`sha-<앞 7자리>`)로 서버를 바꾼다. 이미지를 먼저 받고, 레포를 production으로 맞춘 뒤 그 태그로 `./deploy.sh`를 돌려 응답을 확인한 다음에 `.env`의 `BACKEND_IMAGE`를 고친다. 이미지가 아직 없거나 받지 못하면(main 머지 직후, 네트워크) 1분마다 다시 본다. Caddyfile이 바뀌었으면 Caddy도 다시 띄운다. DB·업로드 파일·인증서는 볼륨에 있어 그대로 남는다.
- **새 이미지가 2분 안에 응답하지 않으면** 이전 이미지로 되돌리고 그 태그를 `deploy/.auto-deploy-failed`에 적어, 같은 이미지는 다시 시도하지 않는다(매분 서비스가 끊기지 않게). 고친 커밋을 내보내면 태그가 바뀌어 다시 시도한다. 같은 이미지로 다시 하려면 그 파일을 지운다. 이때 `systemctl status msg-auto-deploy`가 failed로 보이고 Verify production도 실패한다.
- **확인:** `.github/workflows/verify-production.yml`이 운영 주소 `/api` 응답의 `X-Backend-Version`(Caddy가 `.env`의 `BACKEND_IMAGE`를 붙임)이 기대한 이미지가 될 때까지 기다린다. 20분 안에 안 바뀌면 실패(Actions 탭·메일). 결과는 팀 Discord로도 보낸다(아래 "알림").
- 백엔드 변경이 있으면 보통 2~3분, 화면만 바뀌면 1분 안팎이다. 두 쪽이 몇 분 차이로 바뀌므로 API 응답은 필드를 더하기만 하고, 빼거나 바꿀 때는 두 번에 나눠 내보낸다(먼저 새 필드 추가 → 프론트가 옮긴 뒤 옛 필드 제거).
- DB 마이그레이션이 든 내보내기는 직전 백업을 확인하고 내보낸다(서버 `docker compose logs backend`로 Flyway 결과를 본다).
- **왜 서버가 받아 가나:** GitHub Actions가 서버에 명령을 보내는 방식(OIDC + SSM)은 이 AWS 계정이 무료 플랜이라 IAM 고급 기능이 막혀 쓸 수 없고, 오래 쓰는 AWS 키나 공개 레포의 셀프 호스티드 러너는 새면 서버 관리자 권한을 내준다. 서버가 공개 레포·공개 이미지에서 받아 오기만 하면 지킬 비밀도, 여는 포트도 없다.
- 자동 배포 로그: 서버에서 `journalctl -u msg-auto-deploy -n 50`. 잠깐 멈추려면 `sudo systemctl stop msg-auto-deploy.timer`(다시 켜기는 `start`). 손으로 할 때는 `deploy/auto-deploy.sh`를 직접 실행하거나 `.env` 태그를 고쳐 `./deploy.sh`.

## 알림 (팀 Discord)

- **내보내기 결과:** Verify production이 끝나면 성공·실패를 레포 시크릿 `DISCORD_PRODUCTION_WEBHOOK` 채널로 보낸다(나간 커밋 목록 포함). 실패는 `DISCORD_UPTIME_WEBHOOK` 채널에도 보낸다.
- **업타임 감시:** 레포 밖 외부 감시 서비스가 `/api/notices`(로그인 없이 Vercel → Caddy → 백엔드 → DB를 한 번에 지난다)를 확인해 `DISCORD_UPTIME_WEBHOOK` 채널로 알린다. GitHub 예약 실행(`schedule`)은 이 레포에서 한 번도 돌지 않아 쓰지 않는다.
- 웹훅 주소는 그 채널에 아무나 글을 올릴 수 있는 열쇠라 레포 시크릿에만 둔다(코드·이슈에 쓰지 않는다). 시크릿이 없으면 알림 단계만 건너뛴다. 보내는 일은 `.github/scripts/discord-notify.sh`가 한다(멘션은 울리지 않게 막는다).
- PR·이슈 알림은 레포 Settings → Webhooks의 Discord 웹훅(주소 끝 `/github`)이 보낸다.

## 되돌리기

- **프론트:** Vercel Deployments에서 이전 Production 배포의 ⋯ → Instant Rollback. 고친 커밋을 main에 머지한 뒤 다시 내보낸다(production은 되감을 수 없다).
- **백엔드:** 자동 배포 타이머를 멈추고(`sudo systemctl stop msg-auto-deploy.timer`) 서버 `.env`의 `BACKEND_IMAGE`를 이전 sha 태그로 바꾼 뒤 `./deploy.sh`. 고친 버전을 내보낸 뒤 타이머를 다시 켠다(켜 두면 1분 안에 production 기준으로 되돌린다). **DB 마이그레이션이 들어간 변경은 이미지만 되돌리면 안 맞을 수 있다**(백업에서 복원).
- 로그는 `docker compose logs --tail=100 backend`(caddy·db도 같다)로 본다. 컨테이너 로그는 서비스마다 10MB 파일 3개(최대 30MB)까지만 남고 오래된 것부터 지워진다(`compose.yaml`의 `x-logging`). 백엔드는 파일 로그를 따로 쓰지 않고 이 로그에만 남긴다.

## 배포 뒤 점검표

- [ ] 서버에서 `~/MSG/deploy/check.sh`가 "모두 정상이에요"로 끝나는지 (디스크·백업·자동 배포 타이머·이미지 태그·재시작·스왑을 읽기만 해서 본다. 언제 돌려도 된다)
- [ ] 가입(Turnstile) → 로그인 → 새로고침해도 로그인 유지(Refresh 쿠키) → 로그아웃
- [ ] 접속 IP: `docker compose logs backend`에서 로그인 실패를 여러 번 내 본 뒤, 다른 기기(휴대폰 데이터)에서는 막히지 않는지
- [ ] 자료 업로드 15MB 안팎(Vercel 전달에서 크기 제한이 있는지 문서로 확인하지 못함)
- [ ] 분석: 세 모델 결과와 걸린 시간(2분 안, 진행 중 표시 뒤 결과), 퀴즈 만들기·주관식 채점
- [ ] 탈퇴 → 같은 이메일 재가입이 30일 막히는지
- [ ] `https://<BACKEND_HOST>/swagger-ui/index.html`과 비밀 헤더 없는 `https://<BACKEND_HOST>/api/notices`가 404인지
- [ ] 다음 날 `deploy/backups/`에 백업 파일이 생겼는지

## 백엔드 환경변수

`deploy/backend.env`(백엔드만 읽음)와 `deploy/.env`(compose가 읽음)에 넣는다. DB 접속 주소·계정 이름은 `compose.yaml`이 넣어 준다.

시간대는 환경변수로 넣지 않는다. 백엔드 이미지가 JVM 시간대를 `Asia/Seoul`로 정해 둔다(`backend/Dockerfile`의 `-Duser.timezone`). 응답 시각은 시간대 표시 없이 나가서, 빼면 화면에 9시간 이른 시각이 보인다. 서버 OS 시계(cron)는 그대로 UTC다.

| 묶음 | 환경변수 (값은 쓰지 않는다) |
| ---- | --------------------------- |
| `.env` | `BACKEND_HOST`, `ORIGIN_SECRET`(Vercel 환경변수와 같은 값), `POSTGRES_PASSWORD`(관리자, 백업·복원용), `APP_DB_PASSWORD`(앱 계정), `MIGRATION_DB_PASSWORD`(테이블 변경 계정). 두 계정 비밀번호는 처음 띄울 때 DB에 그대로 만들어진다 |
| 보안 | `JWT_SECRET`, `CORS_ALLOWED_ORIGINS`(운영 주소, 쉼표로 여러 개. 옛 주소 `https://lms-seven-tawny.vercel.app`도 같이 둔다) |
| AI | `OPENAI_API_KEY`·`OPENAI_MODEL`, `ANTHROPIC_API_KEY`·`ANTHROPIC_MODEL`, `GEMINI_API_KEY`·`GEMINI_MODEL` (키나 모델 이름이 없으면 그 모델은 "미설정"), `AI_DAILY_CALL_LIMIT` (서비스 전체 하루 모델 호출 상한, 기본 500, 0이면 상한 없음. 제공사 콘솔 지출 한도와 함께 정한다), `AI_USER_DAILY_CALL_LIMIT` (사용자 한 명의 하루 모델 호출 몫, 분석·퀴즈·채점·개념 설명 합계, 기본 40, 0이면 없음. 계정 몇 개로 전체 상한을 다 쓰지 못하게 전체보다 훨씬 작게 둔다) |
| 가입 | `TURNSTILE_SECRET_KEY` (Cloudflare Turnstile 비밀 키. **운영 프로필은 필수**라 비어 있으면 백엔드가 뜨지 않는다. 프론트 `VITE_TURNSTILE_SITE_KEY`와 같이 켠다). 같은 IP의 가입 시도는 1시간 10번까지다(`app.auth.signup-attempt`, 이메일·카카오 가입 합계. 접속 IP가 정확해야 하므로 아래 점검표의 접속 IP 확인을 같이 본다) |
| 카카오 로그인 | `KAKAO_REST_API_KEY`·`KAKAO_CLIENT_SECRET` (카카오 개발자 콘솔의 REST API 키와 카카오 로그인용 Client Secret. 둘 중 하나나 `KAKAO_REDIRECT_URI`가 비면 카카오 버튼이 숨는다), `KAKAO_ADMIN_KEY` (탈퇴할 때와 가입을 거절할 때 카카오 연결 끊기에 쓴다. **카카오를 켜면 꼭 넣는다**: 비면 연결 끊기를 건너뛰어, 처리방침·약관의 "탈퇴하면 카카오 연결도 끊어요"와 어긋난다), `KAKAO_REDIRECT_URI` (`https://mystudyguide.dev/api/auth/kakao/callback`, 카카오 콘솔에 등록한 주소와 글자까지 같게), `FRONTEND_BASE_URL` (카카오 로그인이 끝나면 돌아갈 화면 주소, Vercel 주소) |
| 구글 로그인 | `GOOGLE_CLIENT_ID`·`GOOGLE_CLIENT_SECRET` (Google Cloud 콘솔 → API 및 서비스 → 사용자 인증 정보의 OAuth 클라이언트 ID·보안 비밀번호), `GOOGLE_REDIRECT_URI` (`https://mystudyguide.dev/api/auth/google/callback`, 콘솔 "승인된 리디렉션 URI"와 글자까지 같게). 셋 중 하나라도 비면 구글 버튼이 숨는다. 동의 화면은 "프로덕션" 게시 상태여야 팀원 아닌 계정도 로그인된다(테스트 상태면 등록한 테스트 사용자만) |
| 메일 | `MAIL_HOST`(`email-smtp.ap-southeast-2.amazonaws.com`)·`MAIL_PORT`(587)·`MAIL_USERNAME`·`MAIL_PASSWORD`(SES 콘솔 "SMTP 설정 → SMTP 자격 증명 생성"의 값, AWS 액세스 키가 아니다)·`MAIL_FROM`(`noreply@mystudyguide.dev`). `MAIL_HOST`나 `MAIL_FROM`이 비면 인증 메일 기능이 꺼진다. 보내는 도메인 `mystudyguide.dev`는 Cloudflare에서 샀고 DNS도 Cloudflare다(DKIM CNAME 3개·`_dmarc` TXT, 모두 회색 구름 "DNS only"). SES가 샌드박스면 SES에 등록한 주소로만 보내진다. 이메일 가입 인증은 `SIGNUP_EMAIL_VERIFICATION=true`, 기존 회원의 로그인 때 한 번 확인은 `LOGIN_EMAIL_VERIFICATION=true`로 따로 켠다(둘 다 기본 꺼짐, 실제 메일이 오는 것을 확인한 뒤 같이 켠다) |
| 재가입 제한 | `REJOIN_HASH_SECRET` (탈퇴한 이메일의 HMAC 키, 32자 이상 무작위 값. 비우면 탈퇴 뒤 30일 재가입 제한이 꺼진다. 운영 중에는 바꾸지 않는다) |
| 선택 | `MATERIAL_CONTENT_ENABLED` (기본 꺼짐. 처리방침에 확정한 뒤에만 켠다), `MATERIAL_USER_MAX_TOTAL_SIZE`·`MATERIAL_USER_MAX_COUNT` (사용자 한 명의 학습자료 저장 상한, 기본 200MB·100개, 0이면 없음. 업로드 폴더는 매일 백업에 통째로 묶여 7일치가 남으므로 디스크 20GB를 보고 정한다) |

- 이미지는 `prod` 프로필로 뜨고 root가 아닌 계정으로 실행한다. 쓸 수 있는 곳은 업로드 폴더 `/data/uploads`(볼륨 `uploads`)뿐이다.
- 백엔드 컨테이너 메모리 한도는 1GB이고 JVM은 그 75%까지 쓴다. DB는 나머지를 쓴다.
- DB 계정 두 개와 `vector` 확장은 `deploy/db-init/01-create-app-db.sh`가 **처음 띄울 때 한 번** 만든다(`backend/db/setup-local-postgres.sh`·CI와 같은 구성). 테이블은 백엔드가 처음 뜰 때 Flyway가 만들고, 운영 프로필은 샘플 데이터를 넣지 않는다.
- 로그인·갱신·로그아웃 API는 `X-Requested-With: XMLHttpRequest` 헤더가 있어야 받는다(프론트 axios가 붙인다). curl로 확인할 때도 이 헤더를 넣는다.
- 운영에서는 Swagger(`/swagger-ui`, `/v3/api-docs`)를 끈다(`application-prod.yaml`, Caddy도 `/api` 밖은 404). API 확인은 로컬에서 한다.

## 실제 접속 IP

요청은 브라우저 → Vercel → Caddy → 백엔드로 온다. Vercel이 `X-Forwarded-For`에 브라우저 IP를 넣어 보내고, Caddy가 그 첫 값 하나만 `X-Forwarded-For`로 넘기며(`Caddyfile`의 `trusted_proxies`·`header_up`), 백엔드는 `server.forward-headers-strategy: native`로 도커 사설망에서 온 이 값을 `getRemoteAddr()`로 쓴다. 이 설정이 없으면 모든 사용자가 Caddy의 IP로 보여 로그인 시도 제한(같은 IP 50번)이 전체에 같이 걸린다.

## Vercel을 거친 요청만 받기

EC2 주소(sslip.io)는 숨긴 주소가 아니라 누구나 바로 요청할 수 있다. Caddy는 `X-Forwarded-For`를 믿으므로, 바로 보낸 요청이 이 값을 꾸미면 IP 기준 로그인·가입 시도 제한을 매번 새로 시작할 수 있다. 그래서 Vercel이 붙인 비밀 헤더(`X-Origin-Secret`)가 `ORIGIN_SECRET`과 같은 `/api` 요청만 백엔드로 넘기고 나머지는 404로 돌려보낸다(`Caddyfile`의 `@fromVercel`). 비밀 값은 백엔드로 넘기지 않는다.

- 값은 `openssl rand -hex 32`로 만들어 서버 `.env`와 Vercel 환경변수(Production·Preview, Sensitive)에 같게 넣는다. 서버 `.env`에 없으면 `docker compose`가 띄우지 않는다.
- 값을 바꿀 때는 Vercel 값을 먼저 바꿔 다시 배포하고 서버 `.env`를 바꿔 `./deploy.sh`. 그 사이 몇십 초는 `/api`가 404다.
- `deploy.sh`의 응답 확인은 도커 안에서 백엔드를 바로 부르므로 이 헤더와 상관없다.

## 백업과 복원

- `deploy/backup.sh`가 매일 DB(`pg_dump` custom 형식)와 업로드 파일(tar)을 `deploy/backups/`에 남기고 **7일이 된 것은 지운다**(최근 7벌). 백업에도 개인정보가 있으므로 서버 밖으로 옮기지 않는다. 탈퇴한 사용자의 정보도 백업에서 7일 안에 지워진다(처리방침 5번).
- 덤프의 목차를 읽고 압축 파일을 검사한 뒤에만 백업으로 남긴다. 실패하면 만들던 파일을 지우고 옛 백업도 지우지 않는다. 결과는 `~/msg-backup.log`에 남는다.
- **백업이 빠졌을 때 알림(선택):** healthchecks.io 같은 무료 확인 서비스에서 "하루 한 번" 검사를 만들고, 그 주소를 crontab 줄 앞에 `BACKUP_PING_URL=<주소> `로 붙인다. 백업이 성공할 때마다 그 주소를 불러, 하루 넘게 안 오면 서비스가 메일을 보낸다.
- 서버(디스크)가 통째로 망가지면 위 백업도 같이 잃는다. 그래서 디스크 스냅샷을 **12시간마다 자동으로**(한국 새벽 4시·오후 4시) 찍어 서버 밖에 7일 보관한다(EC2 → 수명 주기 관리자, 대상 태그 `Name=msg-backend`). 디스크가 암호화되어 있어 스냅샷도 암호화된다. 잃을 수 있는 데이터는 최대 12시간치다. 시연 직전 등 중요한 시점에는 하나를 수동으로 더 만든다(콘솔 → EC2 → 볼륨 → 스냅샷 생성).
- **복원** (같은 서버나 새 서버, 백엔드를 멈춘 상태에서):
  ```bash
  cd ~/MSG/deploy
  docker compose stop backend
  docker compose exec -T db pg_restore -U postgres -d msg --clean --if-exists < backups/db-<날짜>.dump
  docker compose run --rm --no-deps -T --entrypoint sh backend -c 'tar -C /data/uploads -xzf -' < backups/uploads-<날짜>.tar.gz
  ./deploy.sh
  ```

## 다른 서버·AWS 계정으로 옮기기

EC2는 계정 사이에 그대로 넘길 수 없어서, 새 서버를 띄우고 데이터를 옮긴다.

1. 옛 서버에서 `./backup.sh`, 백업 두 파일을 새 서버로 복사(`scp`, 내 PC를 거쳐도 된다. 옮긴 뒤 PC의 사본은 지운다)
2. 새 서버에서 "처음 띄우기" 1~6단계. **`.env`·`backend.env`의 값은 옛 서버와 같게**(`ORIGIN_SECRET`은 Vercel 값과 같아야 하고, 특히 `JWT_SECRET`이 바뀌면 모두 로그아웃되고, `REJOIN_HASH_SECRET`이 바뀌면 재가입 제한 대조가 깨진다)
3. `docker compose up -d db` → 위 **복원** → `./deploy.sh`
4. 새 탄력적 IP라면 Vercel 환경변수 `BACKEND_URL`을 바꾸고 다시 배포(코드는 고치지 않는다). 같은 리전이면 탄력적 IP를 계정 사이에 넘길 수도 있다(주소 유지)
5. 리전·국가가 바뀌면 처리방침 7·8번을 같은 PR에서 고친다
6. 옛 서버의 인스턴스·탄력적 IP·볼륨·스냅샷 삭제

## 비용 관리

- 예산 알림(월 10달러)과 크레딧 잔액을 주마다 본다. 인스턴스를 **중지**해도 디스크(EBS)와 연결 안 된 탄력적 IP는 요금이 나온다.
- 디스크(20GB)는 주마다 서버에서 `df -h`(전체 남은 공간)와 `docker system df`(이미지·볼륨·컨테이너가 쓰는 양)로 본다. 쓰면서 늘어나는 것은 DB·업로드 파일과 그 7일치 백업(`deploy/backups/`)이다.
- AI 요금은 AWS가 아니라 제공사(OpenAI·Anthropic·Google) 콘솔에서 나간다. 지출 한도는 제공사 콘솔과 `AI_DAILY_CALL_LIMIT`로 함께 건다.
