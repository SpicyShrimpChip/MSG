# 새 컴퓨터 세팅 매뉴얼

처음 받은 컴퓨터(노트북, 예비 PC 등)에서 이 프로젝트를 돌리는 순서예요. 비밀값은 이 문서에 쓰지 않고, 각자 만들어서 `backend/.env`에만 둬요(커밋 안 됨).

## 먼저 알아둘 것

- **레포로 같이 오는 것:** 코드, 마이그레이션(표 구조), 샘플 공지, `backend/db/docker-compose.yml`(도커 설계도), DB 만들기 스크립트.
- **컴퓨터마다 새로 만드는 것:** 도커 프로그램, DB 데이터, `backend/.env`(비밀번호·JWT 키). DB 데이터는 컴퓨터끼리 공유되지 않아요.
- **어디까지 필요한가요?**

| 하려는 일 | 필요한 것 |
| --- | --- |
| 화면만 만지기 | Git, Node.js 24 (1번) |
| 백엔드 테스트만 돌리기(`./gradlew test`) | 위 + JDK 17 (도커 불필요, H2 메모리 DB) |
| 로그인·공지 등 실제 데이터로 확인하기 | 위 + Docker Desktop (2번) |

## 설치할 프로그램

| 프로그램 | 비고 |
| --- | --- |
| Git | Windows는 **Git Bash**도 같이 설치돼요. 아래 `.sh` 스크립트는 Git Bash(또는 맥 터미널)에서 실행해요 |
| Node.js 24 | 프론트용 |
| JDK 17 | 백엔드용. 내 JDK 버전과 관계없이 Java 17 문법으로만 컴파일돼요 |
| Docker Desktop | 실제 DB를 쓸 때만. Windows는 설치 화면에서 WSL 2를 고르고, 설치 뒤 **앱을 실행해 왼쪽 아래가 초록색(Engine running)**이 될 때까지 기다려요 |

`psql`은 설치하지 않아도 돼요. PC에 `psql`이 없으면 DB 스크립트가 도커 컨테이너 안의 `psql`을 대신 써요.

## 1. 화면만 보기

```bash
git clone https://github.com/SpicyShrimpChip/MSG.git
cd MSG/frontend
npm ci          # Git 훅도 함께 설치돼요. 패키지가 바뀐 뒤에는 다시 실행해요
npm run dev     # http://localhost:5173
```

기본이 목업 데이터(`VITE_USE_MOCK=true`)라 백엔드 없이 모든 화면이 보여요.

## 2. 백엔드와 DB (실제 데이터)

PostgreSQL(pgvector 포함)은 도커로 켜요. `docker-compose.yml`이 있는 폴더에서 직접 명령을 실행해야 도커가 그 파일을 읽고 이미지를 내려받아요.

**① PostgreSQL 컨테이너 켜기 (처음 한 번)**

```bash
cd MSG/backend/db
POSTGRES_PASSWORD='<관리자 비밀번호>' docker compose up -d
```

PowerShell이라면 아래처럼 해요. 이 비밀번호는 이 컴퓨터의 컨테이너 안에서만 쓰여요.

```bash
$env:POSTGRES_PASSWORD="<관리자 비밀번호>"; docker compose up -d
```

> `docker compose` 명령은 `ps`, `exec`처럼 켜기가 아닌 것도 `POSTGRES_PASSWORD` 변수가 없으면 오류를 내요. 컨테이너를 켠 뒤에는 아래 "매일 쓰는 명령"의 `docker start` 같은 일반 도커 명령을 쓰면 편해요.

**② DB와 계정 만들기, `backend/.env` 만들기 (처음 한 번)**

```bash
cd ..
./db/setup-local-postgres.sh
```

- 앱용·마이그레이션용 계정 비밀번호를 물어봐요(12자 이상). 비밀번호는 `backend/.env`에만 저장되고, JWT 키는 자동으로 만들어져요.
- `msg`(서비스)와 `msg_test`(테스트 전용) 두 DB가 만들어지고, 두 DB 모두에 `vector` 확장이 켜져요.
- PC에 `psql`이 있으면 관리자 비밀번호를 묻고 PC의 `psql`로, 없으면 도커 컨테이너 안의 `psql`로 접속해요(이때는 관리자 비밀번호를 묻지 않아요).

**③ 실행과 테스트**

```bash
./gradlew bootRun    # http://localhost:8080 , 처음 실행할 때 Flyway가 표를 만들어요
./gradlew test       # H2 메모리 DB로 테스트 (도커 불필요)
./gradlew pgTest     # 같은 테스트를 실제 PostgreSQL(msg_test)로
```

`pgTest`를 빠르게(4개로 나눠) 돌리려면 한 번만 준비해요. 안 해도 `pgTest`는 예전처럼 `msg_test` 하나로 돌아요.

```bash
./db/create-test-db-shards.sh                                # msg_1_test ~ msg_4_test를 msg_test와 같은 권한으로 만들어요
echo "msgTestDbShards=4" >> ~/.gradle/gradle.properties      # 내 PC에만 저장돼요(커밋 안 됨)
```

로컬 측정(11/25): `pgTest` 86초 → 47초. `./gradlew test`(H2)는 준비 없이 자동으로 나눠 돌아요(71초 → 40초).

프론트를 이 백엔드에 연결하려면 `frontend/.env.development.local`(커밋 안 됨)에 `VITE_USE_MOCK=false`를 넣어요. 끝나면 지워요.

API 문서(Swagger)는 백엔드를 띄운 뒤 http://localhost:8080/swagger-ui/index.html 에서 봐요(운영에서는 꺼져 있어요).

## 매일 쓰는 명령

컨테이너 이름은 `db-postgres-1`이에요(`docker ps`로 확인).

```bash
docker start db-postgres-1     # PC를 껐다 켠 뒤. Docker Desktop을 먼저 실행해야 해요
docker stop db-postgres-1
docker ps                      # 켜진 컨테이너 보기
```

DB 안을 보려면 `docker exec -it db-postgres-1 psql -U msg_migrator msg`. 나갈 때는 `\q`(슬래시가 아니라 백슬래시)예요. 확인용 SQL은 `docs/backend-design.md` 8번.

## 개발 도구: 가짜 AI 서버·시드·가리기 확인 (개발 전용)

**모두 내 컴퓨터에서만 쓰는 개발 도구예요. 운영 서버·배포 설정에는 쓰지 않아요.**

**가짜 AI 서버** (`tools/fake-llm/server.mjs`, Node만 있으면 돼요): GPT·Claude·Gemini API의 응답 모양을 흉내 내고, 분석·퀴즈·채점·자료 개념·개념 설명·요약마다 백엔드 검증을 통과하는 가짜 답을 줘요. 실제 AI를 부르지 않아 요금이 들지 않고, 판단 내용에는 의미가 없어요.

```bash
node tools/fake-llm/server.mjs      # http://127.0.0.1:4010 (FAKE_LLM_PORT로 바꿔요)
```

백엔드는 코드 수정 없이 환경변수로 붙여요. 키·모델 이름은 아무 값이면 되고, `backend/.env`에 실제 키가 있어도 환경변수가 이겨요. 아래는 Git Bash 기준이고 H2 메모리 DB로 띄우는 예예요(도커 불필요).

```bash
cd backend
export SPRING_PROFILES_ACTIVE=default TURNSTILE_SECRET_KEY= MATERIAL_CONTENT_ENABLED=true DEV_TOOLS_ENABLED=true AI_USER_DAILY_CALL_LIMIT=1000
export OPENAI_API_KEY=fake OPENAI_MODEL=fake-gpt ANTHROPIC_API_KEY=fake ANTHROPIC_MODEL=fake-claude GEMINI_API_KEY=fake GEMINI_MODEL=fake-gemini
export APP_LLM_OPENAI_BASE_URL=http://127.0.0.1:4010 APP_LLM_ANTHROPIC_BASE_URL=http://127.0.0.1:4010 APP_LLM_GEMINI_BASE_URL=http://127.0.0.1:4010
./gradlew bootRun
```

- `TURNSTILE_SECRET_KEY=`(빈 값)은 가입 봇 확인을, `AI_USER_DAILY_CALL_LIMIT`은 하루 호출 한도(기본 40회)를 비켜 가요. `DEV_TOOLS_ENABLED`는 아래 가리기 확인 화면의 서버 재검사용이에요.
- 제공사별 동작 바꾸기: `curl "http://127.0.0.1:4010/__set?openai=fail&gemini=slow:5000"`. 값은 `ok`·`fail`(500)·`429`·`badjson`(JSON이 아닌 답)·`disagree`(모델마다 다른 판단)·`slow:<ms>`, 세 곳을 한 번에 바꿀 때는 `all=`.
- 기능별 호출 수는 `http://127.0.0.1:4010/__state`, 처음 상태로 되돌리기는 `/__reset`이에요.
- 백엔드 지시문의 첫 줄이 바뀌면 가짜 서버가 기능을 구분하지 못해 `unknown`으로 세요. 그때는 `server.mjs`의 `featureOf`를 같이 고쳐요.

**시드** (`tools/seed/seed-local.mjs`): 위처럼 띄운 로컬 백엔드에 테스트 계정·과목(키워드 포함)·가져온 대화 1개·퀴즈 1개를 만들어요. 다시 실행하면 있는 계정·과목은 그대로 써요. 계정과 비밀번호는 실행 결과에 나와요(로컬 전용 값).

```bash
node tools/seed/seed-local.mjs
```

**가리기 확인 화면** (`/dev/mask`): 개발 서버(`npm run dev`)에만 있고 운영 빌드에는 빠져요. 글과 과목 키워드를 넣으면 실제 가리기 결과와 가린 곳마다 종류, 그 대화가 키워드로 분석에 들어가는지 보여 줘요. 서버 재검사(`PersonalInfoDetector`)는 실제 API 모드(`VITE_USE_MOCK=false`, 5174 포트)에서 로그인하고 백엔드를 기본 프로필(H2, `SPRING_PROFILES_ACTIVE=default`)과 `DEV_TOOLS_ENABLED=true`로 띄웠을 때만 돼요. `local`(PostgreSQL)·`prod` 프로필에서는 켜도 이 API가 생기지 않아요.

## VS Code로 DB 보기 (선택)

표를 눈으로 보고 싶으면 VS Code 확장 **PostgreSQL**(Microsoft, `ms-ossdata.vscode-pgsql`, 추천 목록에 들어 있어요)을 설치해요. 왼쪽 코끼리 아이콘 → **Add Connection**에서 아래처럼 채우고 **Test Connection**으로 확인한 뒤 **Save & Connect**를 눌러요. Docker Desktop과 컨테이너가 켜져 있어야 해요.

| 칸 | 값 |
| --- | --- |
| SERVER NAME | `127.0.0.1` (포트는 기본 5432라 따로 안 적어도 돼요) |
| USER NAME | `msg_app` |
| PASSWORD | `backend/.env`의 `DB_PASSWORD` |
| DATABASE NAME | `msg` |

- **계정과 비밀번호는 짝이에요.** `msg_app`은 `DB_PASSWORD`, `msg_migrator`는 `DB_MIGRATION_PASSWORD`예요. 보기만 할 거면 표를 바꿀 수 없는 `msg_app`이 안전해요.
- 비밀번호는 각자 컴퓨터에만 저장되고 레포에는 안 올라가요.
- 확장에는 Copilot AI 기능도 있어요. 실제 사용자 데이터가 든 DB에는 AI 기능을 쓰지 않아요.
- 표 구조를 바꾸는 SQL은 여기서 직접 치지 말고 마이그레이션 파일(`V9__...sql`처럼 다음 번호, `backend/CLAUDE.md` 참고)로 만들어요. 직접 친 SQL은 그 컴퓨터의 DB에만 반영돼요.

## 11/24 전에 세팅한 컴퓨터라면 (이름 변경 + 마이그레이션 합치기)

11/24에 두 가지가 바뀌어 예전 로컬 DB는 그대로 쓸 수 없어요.

- 서비스 이름을 MSG로 통일하면서 DB·계정 이름이 `ai_lms` → `msg`, `ai_lms_test` → `msg_test`, `ai_lms_app` → `msg_app`, `ai_lms_migrator` → `msg_migrator`로 바뀌었어요.
- 첫 운영 배포 전에 마이그레이션 V1~V16을 `V1` 하나로 합쳤어요. 예전 DB에는 V1~V16 기록이 남아 있어 Flyway가 검증 오류를 내요. **로컬 DB는 비우고 다시 만들어요(로컬 데이터는 사라져요).**

계정은 이름만 바꿔 비밀번호를 그대로 쓰고, DB는 비운 채로 다시 만드는 방법이에요.

1. 백엔드(`bootRun`)와 VS Code DB 접속을 끄고, 컨테이너 안에서 계정 이름을 바꾼 뒤 DB를 다시 만들어요. 이미 `msg_*` 이름이면 첫 줄은 건너뛰어요.

   ```bash
   docker exec db-postgres-1 psql -U postgres -v ON_ERROR_STOP=1      -c "ALTER ROLE ai_lms_app RENAME TO msg_app"      -c "ALTER ROLE ai_lms_migrator RENAME TO msg_migrator"
   for old in ai_lms ai_lms_test msg msg_test; do
     docker exec db-postgres-1 psql -U postgres -c "DROP DATABASE IF EXISTS $old"
   done
   for db in msg msg_test; do
     docker exec db-postgres-1 psql -U postgres -v ON_ERROR_STOP=1        -c "CREATE DATABASE $db OWNER msg_migrator ENCODING 'UTF8' TEMPLATE template0"        -c "REVOKE ALL ON DATABASE $db FROM PUBLIC"        -c "GRANT CONNECT ON DATABASE $db TO msg_app"
     docker exec db-postgres-1 psql -U postgres -d $db -v ON_ERROR_STOP=1        -c "CREATE EXTENSION IF NOT EXISTS vector"        -c "REVOKE ALL ON SCHEMA public FROM PUBLIC"        -c "GRANT USAGE ON SCHEMA public TO msg_app"        -c "GRANT ALL ON SCHEMA public TO msg_migrator"        -c "ALTER DEFAULT PRIVILEGES FOR ROLE msg_migrator IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO msg_app"        -c "ALTER DEFAULT PRIVILEGES FOR ROLE msg_migrator IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO msg_app"
   done
   ```

2. `backend/.env`에서 세 줄을 고쳐요. 비밀번호는 그대로예요.

   ```text
   DB_URL=jdbc:postgresql://localhost:5432/msg
   DB_USERNAME=msg_app
   DB_MIGRATION_USERNAME=msg_migrator
   ```

3. `./gradlew pgTest`와 `./gradlew bootRun`으로 확인해요(처음 실행할 때 Flyway가 `V1` 하나로 표를 만들어요). VS Code 확장의 접속 정보(계정·DB 이름)도 새 이름으로 바꿔요.

- Git Bash에서 위 명령의 경로가 이상하게 바뀌면 앞에 `MSYS_NO_PATHCONV=1`을 붙여요(`docs/wiki/tooling.md`).
- 계정 이름을 바꾼 뒤 로그인이 안 되면(옛 MD5 방식 비밀번호는 이름이 바뀌면 지워져요) `ALTER ROLE msg_app PASSWORD '<.env의 DB_PASSWORD>'`처럼 다시 넣어요. 이 PostgreSQL 16 컨테이너의 기본값(SCRAM)이면 그대로 돼요.
- 계정까지 새로 만드는 게 편하면 아래 "처음부터 다시 하고 싶을 때"를 따라 `setup-local-postgres.sh`를 다시 실행해도 돼요.

## 처음부터 다시 하고 싶을 때

데이터가 모두 지워져요. 샘플 공지는 서버를 켜면 다시 들어와요.

```bash
docker rm -f db-postgres-1
docker volume rm db_pgdata
mv backend/.env ~/lms-env.bak     # 스크립트는 .env가 이미 있으면 덮어쓰지 않고 멈춰요
```

그다음 2번의 ①부터 다시 해요.

## 막힐 때

| 증상 | 원인과 해결 |
| --- | --- |
| `docker` 명령을 찾을 수 없어요 | 설치하기 **전에** 열어 둔 터미널·앱은 새 PATH를 몰라요. 터미널(그래도 안 되면 앱)을 껐다 켜요 |
| `//./pipe/docker_engine` 연결 오류 | Docker Desktop이 안 켜진 거예요. 앱을 실행해 초록색이 될 때까지 기다려요. 계속 멈추면 `wsl --update` 후 재부팅 |
| `required variable POSTGRES_PASSWORD is missing` | `docker compose` 명령은 매번 이 변수가 필요해요. 위 ①처럼 값을 넣거나, 켜진 컨테이너는 `docker start` 같은 일반 도커 명령을 써요 |
| `port is already allocated` (5432) | 이 PC에 다른 PostgreSQL이 5432를 쓰고 있어요. 그걸 끄거나 `docker-compose.yml`의 포트를 `127.0.0.1:5433:5432`로 바꾸고 `DB_PORT=5433`으로 스크립트를 실행해요 |
| 스크립트가 "backend/.env가 이미 있어요" | 덮어쓰지 않으려고 멈춘 거예요. 파일을 레포 밖으로 옮긴 뒤 다시 실행해요 |
| 스크립트가 "이미 있는 항목"이라며 멈춰요 | 이전에 만든 DB·계정이 남아 있어요. 위 "처음부터 다시"로 지우거나, 그대로 쓸 거면 `backend/.env`를 직접 채워요 |
| `extension "vector" is not available` | 컨테이너가 pgvector가 없는 일반 `postgres` 이미지예요. `docker-compose.yml`의 이미지(`pgvector/pgvector`)로 다시 만들어요 |
| 백엔드가 `password authentication failed` | `backend/.env`의 계정 비밀번호가 DB와 달라요. DB를 새로 만들고 스크립트를 다시 실행해요 |
| VS Code 확장에서 `getaddrinfo failed` | SERVER NAME에 `localhost:5432`처럼 포트를 붙였어요. 이 칸은 호스트 이름만 받아요. `127.0.0.1`만 적어요 |
| VS Code 확장에서 15초 뒤 시간 초과 | `localhost`가 IPv6로 먼저 시도돼서 그래요(컨테이너는 `127.0.0.1`에만 열려 있어요). SERVER NAME을 `127.0.0.1`로 바꿔요 |
| VS Code 확장에서 `password authentication failed` | 계정과 비밀번호 짝이 안 맞아요. `msg_app`↔`DB_PASSWORD`, `msg_migrator`↔`DB_MIGRATION_PASSWORD`로 확인하고, 복사할 때 `+ / =` 앞에서 끊기거나 공백이 붙지 않았는지 봐요 |
| 테스트가 `_test로 끝나는 DB` 오류로 멈춤 | 일부러 막은 거예요. 테스트는 회원 행을 지우니 `msg_test`에서만 돌아요. `TEST_DB_URL` 환경변수를 설정했다면 이름이 `_test`로 끝나는 DB를 가리키는지 확인해요 |
| 마이그레이션 오류(`checksum`, 이미 적용됨) | 옛 DB에 남은 기록과 파일이 달라요. DB를 새로 만들어요 |
| Windows에서 `.sh`가 안 돌아요 | PowerShell이 아니라 **Git Bash**에서 실행해요 |
| PowerShell에서 `./gradlew`가 안 돌아요 | PowerShell에서는 `.\gradlew.bat bootRun`처럼 써요. Git Bash에서는 `./gradlew` 그대로 돼요 |

## Claude Code를 쓴다면

각 장치가 무엇을 하는지는 루트 `README.md`의 "AI와 함께 개발하는 방식"에 있어요. 여기는 부르는 법만 적어요.

- **레포로 같이 오는 것(할 일 없음):** 규칙(`CLAUDE.md`), 권한·훅(`.claude/settings.json`), 에이전트 `api-contract-checker`·`privacy-reviewer`("계약 확인해 줘", "개인정보 점검해 줘"라고 하면 불러요), 스킬 `/wiki-lesson`, `/pre-merge-check`(머지 전에 직접 쳐요)
- **context7(`.mcp.json`):** 이 폴더를 처음 열 때 켤지 물으면 허용해요. 최신 라이브러리 문서를 찾아 줘요.
- **graphify(코드 그래프):** 스킬(`.claude/skills/graphify/`)은 레포로 오지만 명령은 컴퓨터마다 설치해요. "이거 바꾸면 어디가 깨져?" 같은 구조 질문을 하면 Claude가 설치할지 묻고, 허락하면 설치와 그래프 만들기까지 해요.
- **각자 고르는 것:** superpowers(Claude Code 플러그인).

## 그다음 읽을 것

- 프로젝트 규칙과 미결 사항: `CLAUDE.md`, `backend/CLAUDE.md`, `frontend/CLAUDE.md`
- 겪은 에러와 해결: `docs/wiki/` (작업 전에 `README.md` 목차를 훑어요)
- 백엔드 설계: `docs/backend-design.md`
- 프론트가 백엔드에 바라는 API: `docs/frontend-requests.md`
