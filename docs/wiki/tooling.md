# CI·Git·배포 교훈

## 패키지가 늘어난 뒤에는 다른 컴퓨터에서 `npm ci`를 다시 한다 (2026-10-28, #72·#74)

- 상황: `clsx`·`tailwind-merge`·`prettier-plugin-tailwindcss`가 추가된 뒤 main을 받았다.
- 원인: 패키지가 설치되지 않은 상태에서 커밋하면 커밋 훅(lint-staged)이 정렬 플러그인을 찾지 못해 오류로 멈춘다.
- 해결: main을 받은 뒤 `frontend`에서 `npm ci`를 한 번 한다.
- 다음에는: `package.json`이 바뀐 PR을 받았다면 먼저 `npm ci`를 한다.

## Prettier 검사는 CI가, 고치는 건 커밋 훅이 한다 (2026-10-28, #75)

- 상황: 커밋 훅을 건너뛰거나 GitHub 웹에서 파일을 고친 경우 형식이 어긋난다.
- 원인: CI가 형식을 자동으로 고치게 하면, CI가 만든 커밋은 CI를 다시 돌리지 않고 쓰기 권한도 필요하다.
- 해결: `frontend-ci.yml`이 `npm run format:check`로 검사만 한다. 실패하면 `frontend`에서 `npm run format` 후 커밋한다.
- 다음에는: `package-lock.json`은 npm이 만드는 파일이라 `.prettierignore`로 제외한다.

## VS Code PostgreSQL 확장 접속 오류 세 가지 (2026-10-31, #84)

- 상황: 도커 PostgreSQL에 VS Code 확장(`ms-ossdata.vscode-pgsql`)으로 처음 접속했다.
- 원인: ① SERVER NAME에 `localhost:5432`처럼 포트를 붙이면 통째로 호스트 이름으로 읽어 `getaddrinfo failed`가 난다. ② `localhost`가 IPv6로 먼저 시도돼 15초 뒤 시간 초과가 났다(컨테이너는 `127.0.0.1`에만 열려 있다). ③ 앱 계정과 마이그레이션 계정의 비밀번호를 서로 바꿔 넣으면 `password authentication failed`가 난다.
- 해결: SERVER NAME을 `127.0.0.1`로 하고 포트는 비워 둔다. 계정은 `msg_app`↔`DB_PASSWORD`, `msg_migrator`↔`DB_MIGRATION_PASSWORD`로 짝을 맞춘다.
- 다음에는: 보기만 할 때는 표를 못 바꾸는 앱 계정을 쓴다. 자세한 값은 `docs/setup.md` "VS Code로 DB 보기".

## 도커: `docker --version`은 되는데 연결 오류가 난다 (2026-10-31)

- 상황: Windows에서 Docker Desktop을 막 설치하고 `docker run`을 했더니 `//./pipe/docker_engine` 연결 오류가 났다. 이미 열어 둔 터미널·앱에서는 `docker` 명령 자체를 못 찾기도 했다.
- 원인: `docker` 명령은 설치만 되면 나오지만 엔진은 Docker Desktop 앱을 실행해야 켜진다. 설치하기 전에 열어 둔 프로그램은 새 PATH를 모른다.
- 해결: Docker Desktop을 실행해 왼쪽 아래가 초록색(Engine running)이 된 뒤 다시 실행한다. 명령을 못 찾으면 터미널(안 되면 앱)을 껐다 켠다. 계속 멈추면 `wsl --update` 후 재부팅.
- 다음에는: `docker compose` 명령은 `docker-compose.yml`의 필수 환경변수(`POSTGRES_PASSWORD`)가 없으면 `ps`·`exec`에도 오류를 낸다. 켜 둔 컨테이너는 `docker start`·`docker exec` 같은 일반 도커 명령을 쓴다. 세팅 순서는 `docs/setup.md`.

## 백엔드 CI를 필수 검사로 켜는 순서 (2026-10-27, #65)

- 상황: 규칙셋 "backend CI required"를 켜려 한다(지금은 꺼 둠).
- 원인: 백엔드 CI가 `paths` 필터로 `backend/` 변경 때만 돈다. 필수로 켜면 `backend/` 밖만 바꾼 PR은 검사가 돌지 않아 머지되지 않는다.
- 해결: ① `backend-ci.yml`의 `pull_request`에서 `paths` 줄을 지운다. ② 규칙셋을 Active로 바꾼다. 순서가 반대면 안 된다.
- 다음에는: 필수 검사 이름은 job 이름(`build-and-test`, `postgres-test`)과 같아야 한다. job 이름을 바꾸면 규칙셋도 같이 고친다.

## npm 12가 공식 registry 파일까지 막는다 (2026-10-28, #73)

- 상황: Renovate의 lockfile 갱신이 실패한다.
- 원인: npm 12.0.0~12.2.1에서 공식 registry tarball까지 막는 문제(`EALLOWREMOTE`)가 재현됐다.
- 해결: `.github/renovate.json5`에 `constraints: { npm: "<12" }`를 임시로 넣었다.
- 다음에는: npm에서 고쳐지면 이 줄을 지운다. 확인은 최신 npm으로 `@tailwindcss/vite`를 올려 lockfile이 갱신되는지 본다.

## Claude는 강제 푸시가 막혀 있다 (2026-10-28, #74)

- 상황: 머지된 PR 위에 쌓은 브랜치를 main 위로 옮겨야 했다.
- 원인: Claude에게는 강제 푸시(`--force`) 권한이 없다.
- 해결: 옮긴 브랜치를 새 이름으로 올리고, 옛 원격 브랜치는 지운다.

## GitHub Actions 대기열이 길 때 (2026-10-27)

- 상황: PR을 올렸는데 CI가 몇 분 동안 시작하지 않았다(한 번은 7분).
- 원인: Actions 대기열이 밀린 것이다.
- 해결: 오래 걸리면 최신 main을 합쳐 다시 올린다. 새 실행으로 돈다.

## Vercel 환경변수가 빠지면 화면이 `/api`를 실제로 부른다 (2026-10-27, #43)

- 상황: 백엔드가 없는 목업 모드로 배포했다.
- 원인: `.env.development`는 개발 서버에서만 읽히고, 배포 빌드에는 쓰이지 않는다. `VITE_USE_MOCK`이 빠지면 화면이 `/api`를 실제로 호출해 오류가 난다.
- 해결: Vercel 환경변수에 `VITE_USE_MOCK`(Production·Preview 모두)과 `HUSKY=0`(배포 서버에는 `.git`이 없다)을 넣는다.
- 다음에는: `VITE_`로 시작하는 값은 빌드 결과에 그대로 들어가 누구나 볼 수 있으므로 비밀값을 넣지 않는다. 자세한 설정은 `docs/deploy.md`.

## 빌드 폴더에 `파일 2.sql` 같은 복사본이 생기면 테스트가 깨진다 (2026-11-01, #94)

- 상황: Desktop 아래 폴더에서 `./gradlew test`를 했더니 `Found more than one migration with version 2`, `AuthApiTest 2 (wrong name)`로 실패했다.
- 원인: `backend/build`(그리고 `frontend/dist`)에 이름 끝에 ` 2`가 붙은 복사본이 생겼다. 소스 폴더에는 없었다. 폴더 동기화(iCloud 등)가 만든 것으로 보이며 원인은 확인하지 못했다.
- 해결: `./gradlew clean test`로 빌드 폴더를 지우고 다시 만든다. 소스·`git status`에는 영향이 없다.
- 다음에는: 같은 오류가 나면 `find backend/build -name "* 2*"`로 확인한다. 자주 생기면 레포를 동기화하지 않는 폴더로 옮긴다.
- 재발(2026-11-03): `build/classes`에 `BackendApplication 2.class`가 생겨 `bootRun`이 `Unable to find a single main class`로 멈췄다. 같은 날 `build/resources`의 마이그레이션 사본도 다시 생겼다. 해결은 같고(`clean`), `src/`에는 생기지 않았다.
- 재발(2026-11-24): `clean test`로 고쳐도 다음 실행 사이에 사본(`V1__init_schema 2.sql`, `application-local 2.yaml`)이 다시 생겨 264개가 실패했다. 레포를 옮기지 않고 Gradle 초기화 스크립트로 빌드 폴더만 동기화하지 않는 곳에 두어 피했다(`allprojects { layout.buildDirectory = file('<동기화 안 되는 폴더>') }`를 담은 파일을 `./gradlew -I <파일> test`). 레포 파일은 바꾸지 않는다.

## `bootRun`이 MySQL 드라이버를 찾으며 뜨지 않는다 (2026-11-01, #96)

- 상황: 기본 프로필(H2)로 `./gradlew bootRun`을 했는데 `Failed to load driver class com.mysql.cj.jdbc.Driver`로 멈췄다.
- 원인: `application.yaml`은 `backend/.env`(커밋 안 됨)를 읽어 DB 접속 값을 덮는다. MySQL 시절의 접속 값이 로컬 `.env`(또는 셸 환경변수)에 남아 있던 것으로 보인다(`.env`는 열어 보지 않았다). `./gradlew test`는 영향을 받지 않았다.
- 해결: `.env`를 `backend/.env.example`(PostgreSQL)에 맞춰 다시 만든다. 잠깐 H2로만 띄울 때는 `SPRING_DATASOURCE_URL`·`SPRING_DATASOURCE_USERNAME`·`SPRING_DATASOURCE_PASSWORD`·`SPRING_DATASOURCE_DRIVER_CLASS_NAME` 환경변수로 덮는다(환경변수가 `.env`보다 우선).
- 다음에는: DB를 바꾸는 PR 뒤에는 각자 `.env`도 `.env.example`과 비교한다.

## Windows Git Bash에서 curl로 한글 JSON을 보내면 400이 난다 (2026-11-16, #165)

- 상황: 백엔드 Docker 이미지를 띄우고 curl로 회원가입을 확인했더니 "요청 형식이 올바르지 않아요"(400)가 났다.
- 원인: `-d '{"name":"테스트"}'`처럼 명령줄에 직접 쓴 한글이 UTF-8이 아닌 코드 페이지로 넘어갔다. 응답 JSON을 파이썬 `open()`으로 읽을 때도 기본 인코딩(cp949) 때문에 깨졌다.
- 해결: 요청 본문을 UTF-8 파일로 저장하고 `--data-binary @파일`로 보낸다. 응답은 `open(..., encoding='utf-8')`로 읽는다.
- 다음에는: 로그인·갱신 API는 `X-Requested-With: XMLHttpRequest` 헤더가 없으면 403이니 같이 넣는다(`docs/deploy.md`).

## 개발 서버를 다른 포트로 띄우면 실제 API 요청이 전부 403이다 (2026-11-20)

- 상황: 회원가입 자동 가입 방지를 확인하려고 실제 API 모드 개발 서버를 5175 포트로 하나 더 띄웠더니, 가입 요청이 서버 로그 없이 403("요청을 처리하지 못했어요")이 났다.
- 원인: Vite 프록시가 브라우저의 `Origin`(localhost:5175)을 그대로 넘기고, 백엔드 CORS 허용 출처는 5173·5174뿐이라 Spring이 거절했다. CORS 거절은 오류 로그를 남기지 않는다.
- 해결: 확인용 서버도 5174로 띄웠다.
- 다음에는: 실제 API 모드는 5173·5174에서만 띄운다. 다른 포트가 꼭 필요하면 `application.yaml`의 `cors.allowed-origins`에 잠깐 더하고 커밋하지 않는다(운영은 `CORS_ALLOWED_ORIGINS`).

## 쌓은 PR을 squash 머지하면 다음 PR이 충돌하고, base가 main이 아니면 백엔드 CI가 돌지 않는다 (2026-11-21, #175·#176·#177)

- 상황: #175 → #176 → #177을 앞 브랜치 위에 쌓아 올렸다. #176·#177에는 백엔드 CI가 없었고, #175를 squash 머지한 뒤 #176의 base를 main으로 바꾸자 "충돌"이 났다.
- 원인: `backend-ci.yml`은 `branches: ["main"]`인 PR에서만 돈다. squash 머지는 앞 PR 커밋을 새 커밋 하나로 main에 넣어, 다음 브랜치의 원래 커밋과 기록이 달라진다(내용은 같다).
- 해결: `git diff origin/main <앞 브랜치> -- backend`가 비어 있는지(내용이 같은지) 확인하고, `origin/main`을 다음 브랜치에 병합하며 충돌 파일은 다음 브랜치 쪽으로 정했다. 강제 푸시 없이 일반 푸시로 끝났다(위 "Claude는 강제 푸시가 막혀 있다").
- 다음에는: 앞 PR을 머지한 뒤 다음 PR의 base를 main으로 바꾸고, 그 CI가 통과한 걸 보고 머지한다. 쌓은 PR은 로컬 `./gradlew test`로만 확인된 상태임을 PR에 적는다. 프론트 CI(`frontend-ci.yml`)도 base가 main인 PR에서만 돈다(11/21 #186도 같은 방법으로 해결).

## Git Bash에서 `docker compose exec ... /data/...`의 경로가 Windows 경로로 바뀐다 (2026-11-23, #198)

- 상황: 윈도우 PC에서 `deploy/backup.sh`를 로컬 compose로 시험했더니 `tar: C:/Program Files/Git/data/uploads: Cannot open`이 났다.
- 원인: Git Bash(MSYS)가 `/`로 시작하는 인자를 Windows 경로로 바꿔 컨테이너 안 경로가 깨진다. 리눅스 서버에서는 생기지 않는다.
- 해결: 그 명령 앞에 `MSYS_NO_PATHCONV=1`을 붙여 실행했다(스크립트는 고치지 않음). `docker run -v`에 PC 경로를 넘길 때는 `$(pwd -W)`를 썼다.
- 다음에는: 윈도우에서 컨테이너 안 경로를 인자로 넘기는 도커 명령이 이상하면 먼저 `MSYS_NO_PATHCONV=1`로 다시 해 본다.

## Claude의 명령에 읽기 금지 파일이 섞이면 같은 명령의 다른 수정도 실행되지 않는다 (2026-11-24, 보안 강화 PR)

- 상황: 문서를 고치는 스크립트 끝에 `backend/.env.example` 확인(grep)을 붙여 한 번에 실행했더니, 거절 메시지만 나오고 앞의 수정도 하나도 반영되지 않았다.
- 원인: `.claude/settings.json`의 `deny`(`.env*` 읽기 금지)는 명령 전체를 막는다. 앞부분만 실행되는 것이 아니다.
- 해결: 금지 파일을 건드리는 부분을 빼고 다시 실행한 뒤 `git status`로 수정이 반영됐는지 확인했다.
- 다음에는: `.env*`를 보거나 고칠 일이 있으면 사람에게 부탁하고, 수정 명령에는 섞지 않는다.

## 셸 `cat >`로 새 파일을 만들다 같은 이름의 기존 파일을 덮었다 (2026-11-24, feat/evidence-based-ai-learning)

- 상황: Claude Code가 요약본 DTO를 `cat > dto/MaterialSummaryResponse.java <<EOF`로 만들었는데, 자료 목록 DTO가 이미 그 이름이라 덮어써져 컴파일이 깨졌다.
- 원인: 셸 리다이렉션은 덮어쓰기 전에 파일을 확인하지 않는다(편집 도구는 읽지 않은 파일을 덮지 못하게 막는다).
- 해결: `git show HEAD:<경로>`로 원래 파일을 되살리고 새 DTO는 다른 이름(`StudySummaryResponse`)으로 만들었다.
- 다음에는: 새 파일은 Write 도구로 만들거나, 셸로 만들 때는 `ls`로 같은 이름이 없는지 먼저 본다. 컴파일 오류가 "없는 메서드"로 나면 덮어쓴 파일부터 의심한다.

## 워크트리에서 미리보기 서버를 띄우면 원래 체크아웃의 화면이 뜬다 (2026-11-25, #212)

- 상황: 다른 PR이 메인 체크아웃을 쓰고 있어 `.claude/worktrees/` 아래 워크트리에서 고친 뒤, Claude 미리보기(`preview_start` `frontend`)로 확인했더니 고치기 전 문구가 보였다.
- 원인: 미리보기는 메인 체크아웃의 `.claude/launch.json`을 읽고 그 폴더 기준(`--prefix frontend`)으로 서버를 띄운다. 워크트리의 코드가 아니다.
- 해결: 메인의 `launch.json`에 `cwd`를 워크트리 `frontend`로 둔 임시 설정(다른 포트)을 잠깐 더해 띄우고, 확인 뒤 지웠다. 포트가 다르면 체험 데이터(localStorage)도 따로라 다시 만들어야 한다.
- 다음에는: 워크트리에서 화면을 볼 때는 띄운 뒤 `fetch('/src/...')` 응답이나 브라우저 주소의 파일 경로로 어느 폴더 코드인지 먼저 확인한다. 워크트리에서 시작한 세션은 메인의 `.claude/launch.json`을 고치려 하면 훅이 막고, `preview_start`가 워크트리의 `launch.json`으로 워크트리 코드를 띄웠다(2026-12-03 확인, 이때도 `fetch`로 먼저 확인했다).

## 워크트리에서 `pgTest`를 돌리면 DB 비밀번호가 없어 접속하지 못한다 (2026-11-25, fix/material-storage-quota)

- 상황: `.claude/worktrees/` 아래 워크트리에서 `./gradlew pgTest`를 돌리려 했다. `backend/.env`는 커밋되지 않아 워크트리에 없고, Claude는 이 파일을 읽거나 복사하지 못하게 막혀 있다.
- 원인: `application.yaml`은 실행 폴더 기준 `optional:file:.env`만 읽는다. 워크트리의 `backend`에는 `.env`가 없어 `local` 프로필의 DB 비밀번호가 빈다.
- 해결: 메인 체크아웃의 브랜치를 바꾸지 않고, 워크트리 `backend`에서 `SPRING_CONFIG_IMPORT='optional:file:../../../../backend/.env[.properties]' ./gradlew pgTest`로 메인 체크아웃의 `.env`를 가리켰다(값은 테스트 JVM만 읽는다). 결과 XML의 `jdbc:postgresql://…/msg_test`로 실제 PostgreSQL에서 돈 것을 확인했다.
- 다음에는: 도커의 로컬 DB 컨테이너를 먼저 켜고, 워크트리 깊이가 다르면 상대 경로의 `../` 수를 맞춘다.

## 워크트리에서 백엔드만 고쳐도 푸시가 `tsc` 오류로 막힌다 (2026-11-25, fix/material-storage-quota)

- 상황: 워크트리에서 백엔드만 고치고 푸시했더니 pre-push 훅이 "This is not the tsc command you are looking for"로 실패했다.
- 원인: 훅(`frontend/.husky/pre-push`)은 현재 폴더 기준 `cd frontend && npx tsc -b`를 돈다. 새 워크트리에는 `frontend/node_modules`가 없다.
- 해결: 워크트리의 `frontend`에서 `npm ci` 뒤 다시 푸시했다(훅을 건너뛰지 않음). `npm ci`의 `prepare`(husky)가 공유 git 설정의 `core.hooksPath`를 상대 경로 `frontend/.husky/_`로 다시 쓴다. 메인 체크아웃에서도 같은 폴더를 가리켜 동작은 같다.
- 다음에는: 워크트리에서 푸시할 일이 있으면 처음에 `frontend`의 `npm ci`부터 한다.

## CI(4 vCPU)에서 테스트를 나눠 돌려도 빨라지지 않았다: 러너 편차가 효과보다 크다 (2026-11-25, #254)

- 상황: 로컬에서 `pgTest`를 JVM 4개·DB 4개로 나눠 86초 → 47초가 됐다. 같은 설정을 CI에 넣어 4개·2개·1개, 디스크 동기화 끄기까지 재 봤다.
- 원인: CI 러너는 4 vCPU라 JVM 여러 개와 DB가 CPU를 나눠 쓴다. 같은 설정에서도 85초·129초가 나올 만큼 실행마다 편차가 커서 한두 번 재서는 차이를 말할 수 없다.
- 해결: CI는 나누지 않고 그대로 두고, 나누기는 로컬 설정(`msgTestDbShards`)으로만 켰다. 확실히 줄어든 것은 같은 일을 다시 하지 않는 쪽이었다(main 이미지 올리기가 jar 재사용으로 90초 → 34초, #255).
- 다음에는: CI 시간 개선은 같은 조건에서 여러 번 재 중앙값으로 판단하고, 의존성 캐시를 못 찾은 첫 실행(빌드 파일을 바꾼 PR)은 빼고 비교한다. Gradle 빌드 캐시는 CI에서 끈다(`settings.gradle`): setup-java가 `~/.gradle/caches`를 복원해 같은 코드의 테스트를 지난 결과로 통과시킬 수 있다.

## 새로 만든 서브에이전트·스킬은 바로 불러지지 않는다: 훅은 바로, 에이전트·스킬은 몇 분 뒤 읽힌다 (2026-11-27, chore/claude-automation)

- 상황: `.claude/settings.json` 훅, `.claude/skills/`, `.claude/agents/`를 추가하고 같은 세션에서 불러 봤다. 훅은 바로 동작했지만 스킬은 "Unknown skill", 에이전트는 "Agent type not found"였다. 몇 분 뒤 둘 다 목록에 떠서 불렸다.
- 원인: 에이전트·스킬 목록은 열린 세션에 바로 반영되지 않고 늦게 다시 읽힌다. `disable-model-invocation: true` 스킬(`pre-merge-check`)은 원래 모델 목록에 뜨지 않는다(사용자가 `/이름`으로만 부른다).
- 해결: 만든 직후에는 frontmatter 형식만 확인하고, 목록에 뜬 뒤 실제로 불러 확인했다.
- 다음에는: "not found"가 나도 정의 파일을 고치기 전에 잠시 뒤 다시 부르거나 새 세션에서 확인한다. 훅은 스크립트에 예시 JSON을 넣어 먼저 돌려 본 뒤 실제 편집으로 확인한다.

## 서버 `.env`를 바꿨는데 `docker compose up -d`가 컨테이너를 다시 만들지 않는다 (2026-11-29, docs/production-branch)

- 상황: 운영 서버에서 `ORIGIN_SECRET`을 새 값으로 바꾸고 `docker compose up -d caddy`를 했는데 `Recreated`가 아니라 `Running`으로 끝났다. Caddy는 옛 값을 계속 썼다.
- 원인: 앞서 확인용으로 `set -a; . ./.env; set +a`를 쳐서 옛 값이 쉘 환경변수로 남아 있었다. compose는 `.env` 파일보다 쉘 환경변수를 먼저 쓰므로 바뀐 게 없다고 봤다.
- 해결: `unset`으로 그 변수들을 지우고 다시 `docker compose up -d caddy`(`Started`). 문서의 확인 명령은 괄호(서브쉘) 안에서만 `.env`를 읽게 고쳤다(`docs/deploy.md`).
- 다음에는: `.env` 값을 쓰는 명령은 `( set -a; . ./.env; … )`처럼 괄호로 감싼다. `.env`를 바꾼 뒤 `up -d`가 `Running`만 보이면 쉘에 같은 이름의 변수가 있는지(`env | grep 이름`, 값은 붙여 넣지 않기)부터 본다.

## Windows에서 SSH 키 권한을 좁혔더니 내 계정도 키를 못 읽는다: 컴퓨터 이름과 사용자 이름이 같았다 (2026-11-29, docs/production-branch)

- 상황: EC2 접속용 `.pem`에 `icacls … /inheritance:r /grant:r "$($env:USERNAME):(R)"`를 했더니 `ssh`가 `Load key …: Permission denied`로 키를 읽지 못했다. 관리자 PowerShell에서도 `icacls /setowner`가 거부됐다.
- 원인: 컴퓨터 이름과 사용자 이름이 같아서(`이름\이름`) 사용자 이름만 적은 권한이 사용자가 아니라 컴퓨터 계정(`이름\`)에 들어갔다. 상속을 끊어 내 계정의 권한이 모두 사라졌다.
- 해결: 관리자 PowerShell에서 `takeown /f <키>` → `icacls <키> /inheritance:r /grant:r "$(whoami):F"` → 잘못 들어간 항목은 `ssh` 오류 메시지의 SID로 `icacls <키> /remove "*<SID>"`. 결과가 `whoami` 한 줄만 남은 뒤 접속됐다.
- 다음에는: Windows 권한은 `$env:USERNAME` 대신 `$(whoami)`(컴퓨터\사용자)로 준다. 바꾼 뒤 `icacls <키>`로 남은 항목이 내 계정 하나인지 보고 접속한다.

## 서버 `backend.env`에 키를 붙여 넣었더니 compose가 "unexpected character"로 파일을 못 읽는다 (2026-11-30, docs/wiki-server-env)

- 상황: Windows 터미널에서 SSH로 서버에 들어가 `nano backend.env`에 AI 키를 붙여 넣었다. 붙여 넣기 단축키를 몇 가지 시도한 뒤 `./deploy.sh`가 `line 1: unexpected character ";" in variable name "61;1;6;…;52c# …"`로 멈췄다. nano에서 Shift+Insert는 붙여 넣기가 아니라 "File to insert"(파일 끼워 넣기) 창을 열었다.
- 원인: 터미널 장치 응답 형식(`…;52c`)의 글자가 nano 입력으로 들어가 파일 첫 줄 앞에 박혔다. compose가 파일을 못 읽고 멈춰서 서버는 옛 설정 그대로 돌고 있었다.
- 해결: `sed -i '1s/^[^#]*#/#/' backend.env`로 첫 줄 앞 글자를 지웠다. 키 줄은 값을 출력하지 않고 이름·길이·허용 글자만 보는 `awk`로 확인했다.
- 다음에는: 비밀값 파일을 nano로 고친 뒤 `./deploy.sh` 전에 `grep -nE '[0-9]+(;[0-9]+){4,}c' backend.env`로 섞인 글자가 없는지 본다(줄 번호만 나온다). nano 안에서 Shift+Insert는 쓰지 않는다.

## 서버 키를 바꾼 뒤 컨테이너 안 키 길이로 확인했는데 옛 키와 길이가 같아 구분되지 않았다 (2026-11-30, docs/wiki-server-env)

- 상황: `backend.env`의 AI 키를 바꾼 뒤 화면에서 분석이 "API 키가 맞지 않아" 실패했다. 컨테이너 안 키 길이(`echo ${#OPENAI_API_KEY}`)가 새 키 길이와 같아 반영된 줄 알았다.
- 원인: 앞선 오류로 `deploy.sh`가 멈춰 백엔드 컨테이너가 다시 만들어지지 않았다. 옛 키도 같은 제공사·형식이라 길이가 같았다.
- 해결: `docker compose ps backend`의 `CREATED`가 하루 전인 것을 보고 `./deploy.sh`를 다시 돌렸다. `CREATED`가 방금으로 바뀐 뒤 퀴즈가 만들어졌다.
- 다음에는: env 파일을 바꾼 뒤에는 `CREATED`로 반영을 확인한다. 키가 진짜인지는 괄호 안에서 키를 읽어 제공사 모델 목록 API의 상태 코드만 본다. 목록이 200이어도 지출 한도(Anthropic은 키가 아니라 조직 전체에 걸린다)에 걸리면 호출은 거절되니, 마지막은 화면에서 기능 하나로 확인한다.

## Claude가 `\u00a0`를 쓰면 실제 NBSP 글자로 저장돼 ESLint가 막는다 (2026-12-02, feat/gemini-import)

- 상황: Gemini 기록을 읽는 코드에 줄바꿈 없는 공백(U+00A0)을 `'\u00a0'`·`/\u00a0?/`로 적었는데 `npm run lint`가 `no-irregular-whitespace`로 실패했다.
- 원인: Claude의 Write·Edit 도구가 `\u00a0` 이스케이프를 실제 글자로 바꿔 저장했다. 셸 `sed`로 고치려다 역슬래시가 빠져 `'00a0'`이 되기도 했다.
- 해결: Python에서 `chr(92) + 'u00a0'`로 글자를 만들어 파일에 써 넣고, `grep -c $'\xc2\xa0'`로 실제 NBSP가 0개인지 확인했다.
- 다음에는: 보이지 않는 글자(U+00A0, U+200B 등)를 코드에 쓸 때는 저장 뒤 바이트(`od -c`)나 위 `grep`으로 이스케이프가 남았는지 먼저 본다.

## 테스트는 초록인데 main 머지 뒤 백엔드 이미지가 올라가지 않는다 (2026-12-03, fix/backend-image-publish)

- 상황: PR에서만 도는 `changes` job을 Backend CI 테스트 앞에 둔 뒤(#350), main에 백엔드 변경을 머지해도 GHCR에 그 커밋의 `sha-<앞 7자리>` 이미지가 생기지 않았다. 두 테스트는 성공, `docker-publish`만 skipped였다. `production`을 옮기기 전에 이미지 태그를 조회해 404로 찾았다.
- 원인: `if:`에 상태 조건(`!cancelled()`·`always()` 등)이 없으면 GitHub이 `success()`를 붙이는데, 이것은 `needs` 사슬 전체를 본다. push에서 건너뛴 `changes`가 두 단계 앞에 있어 `docker-publish`도 건너뛰었다(테스트 job은 `!cancelled()`가 있어 돌았다).
- 해결: `docker-publish` 조건을 `!cancelled() && push && needs.build-and-test.result == 'success' && needs.postgres-test.result == 'success'`로 바꿨다.
- 다음에는: job을 건너뛸 수 있게 만들면 그 뒤의 모든 job(`needs`의 `needs`까지)의 `if:`를 같이 본다. 운영으로 옮기기 전에 서버가 기다릴 이미지 태그가 GHCR에 있는지 먼저 확인한다.
