# 백엔드 설계 — DB·인증·확장 구조

이 문서는 백엔드가 지금 만든 것과, 앞으로 만들 기능이 붙을 자리를 정리한다.
**지금 만든 것**과 **설계만 한 것(아직 테이블·코드 없음)**을 구분해서 읽는다. 설계 부분은 기능을 만들 때 바뀔 수 있다.

## 1. 데이터 저장소 역할

| 저장소 | 상태 | 담는 것 |
| --- | --- | --- |
| **PostgreSQL** (`msg`) | 사용 중 | 회원·인증 세션, 과목, 학습 기록, 숙련도·근거, 커리큘럼, 업로드 파일 메타데이터, 자료 조각(Chunk) 원문, AI 생성 결과 메타데이터, 대시보드 배치. **소유권(누구 데이터인지)의 기준** |
| **벡터 검색** (pgvector) | 확장만 설치(`db/vector`). 임베딩 테이블은 챗봇 검색 구현 때 추가 | 자료 조각 임베딩, 유사도 검색용 인덱스. 같은 PostgreSQL 안에 두므로 `user_id` 조건을 SQL로 함께 건다 |
| **파일 저장소** (`global/storage`) | `FileStorage` 인터페이스 + `LocalFileStorage`(로컬 폴더, `app.storage.local.root`) 구현. 운영은 도커 볼륨, S3는 쓰지 않는다(`docs/deploy.md`) | 업로드 원본(자료·과목을 지울 때까지 보관), 나중에 AI가 만든 이미지·영상 파일 |

- 벡터 DB는 **검색 인덱스일 뿐 원본이 아니다.** 임베딩은 자료 조각 원문에서 언제든 다시 만들 수 있어야 한다.
- 로컬 테스트는 H2(PostgreSQL 모드)도 지원한다. 두 DB에서 모두 돌도록 DB 전용 문법(JSON 타입, 전용 함수)은 쓰지 않는다. H2에 없는 pgvector 확장은 `db/vector/` 마이그레이션으로 분리해 local·prod에서만 적용한다.

## 2. 지금 만든 테이블 (Flyway `backend/src/main/resources/db/migration`)

마이그레이션 파일 목록과 합친 이력은 `docs/backend-guide.md` 3절, 다음 번호는 `backend/CLAUDE.md` "DB 마이그레이션"이 기준이다. 아래는 영역별 표다.

| 영역 | 테이블 | 내용 |
| --- | --- | --- |
| 회원·세션·공지 | `users`, `refresh_token`, `user_social_account`, `withdrawn_account`, `email_code`, `notice` | 회원, 로그인 세션, 카카오 연결(회원번호만), 탈퇴 뒤 재가입 제한(이메일 HMAC만), 이메일 인증 코드(BCrypt 해시만, 24시간 뒤 삭제), 공지사항(본문 `content`는 글자만 저장, 수정 시각 `updated_at`, 작성한 관리자 `author_id`는 탈퇴하면 NULL) |
| 내 과목 | `course`, `course_keyword` | 내 과목과 키워드(입력 순서 `sort_order`) |
| 학습자료 | `material`, `file_deletion_task`, `material_concept`, `material_summary` | 올린 자료의 정보(파일 내용은 저장소), 지우지 못한 저장소 파일의 재시도 목록, 자료에서 뽑아 근거를 확인한 핵심 개념, 요약본. 자료·사용자 삭제 때 CASCADE(`file_deletion_task`는 FK 없음) |
| AI 대화 가져오기 | `conversation_import`, `conversation_import_request`, `conversation`, `conversation_part`, `conversation_message` | 가져오기 작업과 받은 요청 번호(재전송 중복 방지), 대화·조각·메시지. 프론트가 가린 글만 저장한다 |
| 학습 대화 분석 | `analysis_run`, `analysis_run_conversation`, `analysis_model_result`, `analysis_concept_judgment`, `analysis_judgment_evidence`, `analysis_concept_consensus`, `concept_feedback`, `concept_mastery` | 모델별 결과 원본·검증한 판단·근거 메시지·개념별 비교, 학습 피드백, 숙련도 기록(변화 추이). 아래 "학습 대화 개념 분석" |
| 퀴즈·평가 | `quiz`, `quiz_question`, `quiz_choice`, `quiz_question_concept`, `quiz_submission`, `quiz_answer`, `quiz_suggestion`, `quiz_generation`, `quiz_question_accepted_answer`, `quiz_question_rubric`, `quiz_answer_rubric_score`, `quiz_grading_run`, `quiz_ai_call` | 일반 퀴즈(학습 모드 3가지)·모의시험·사전·사후평가·개념 확인 퀴즈가 모두 `quiz` 행이다. 제출·채점 결과, AI 만들기 요청, 채점 실행 예약, 모델 호출 기록. 아래 "퀴즈·학습 모드" |
| 개념 학습 기록 | `concept_study_progress` | 사용자·자료·개념 키마다 학습 완료 기록 |
| AI 이용 한도 | `user_ai_usage`, `ai_daily_usage`, `user_ai_call_daily` | 사용자별 24시간 횟수, 서비스 전체·사용자별 하루 호출 수(`docs/backend-guide.md` 4절) |
| (확장) `db/vector/V0_1__enable_pgvector.sql` | - | pgvector `vector` 확장. H2에는 없어 local·prod·`pgTest`에서만 읽는다. 버전을 `0.1`로 둬서 항상 `V1`보다 먼저 돈다 |
| (데이터) `db/seed/R__sample_notices.sql` | - | 로컬 샘플 공지 3건. **운영(prod) 프로필은 이 폴더를 읽지 않는다** |

- 테이블 구조는 Flyway 마이그레이션 파일로만 바꾼다. 이미 적용된 `V*` 파일은 고치지 않고 새 번호를 추가한다.
- Hibernate는 `ddl-auto: validate`로 엔티티와 테이블이 맞는지 검사만 한다.

### `notice`

- 본문은 **글자로만** 저장하고 보여 준다(HTML·마크다운으로 해석하지 않음). 제목 100자, 본문 5000자.
- 본문 컬럼은 비어 있을 수 있다(API는 빈 문자열로 내려준다).
- `author_id`는 공개 응답에 내보내지 않는다. 쓰기·수정·삭제는 `/api/admin/notices`(관리자 전용)만 한다.

### `users`

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| `id` | BIGINT PK | |
| `email` | VARCHAR(254) **UNIQUE** | 소문자로 저장. 중복은 앱 검사 + DB 제약으로 막는다 |
| `password_hash` | VARCHAR(100) NULL | BCrypt 해시 (원본 저장 안 함). 카카오로만 가입한 계정은 NULL(비밀번호 로그인은 늘 실패) |
| `name` | VARCHAR(30) | |
| `role` | VARCHAR(20) | `USER` 또는 `ADMIN`. 가입하면 항상 `USER`, 관리자는 이 값을 DB에서 직접 `ADMIN`으로 바꿔 지정한다(역할 변경 API 없음) |
| `ai_analysis_consent` | BOOLEAN | AI 대화 분석 동의(선택) |
| `ai_analysis_consented_at` | TIMESTAMP(6) NULL | 동의 시각 |
| `terms_agreed_at`, `privacy_agreed_at` | TIMESTAMP(6) | 필수 동의 시각 |
| `email_verified_at` | TIMESTAMP(6) NULL | 가입한 이메일을 확인한 시각(V8). 이메일 인증 코드로 가입·비밀번호 재설정·카카오·구글 가입과 연결 때 채운다. 확인하지 않았으면 NULL |
| `learning_purpose` | VARCHAR(20) DEFAULT `UNDECIDED` | 주된 학습 목적 `EXAM_PREP`/`SELF_DEVELOPMENT`/`WORK`/`UNDECIDED` 퀴즈 만들기의 기본 모드 |
| `job_field` | VARCHAR(40) NULL | 관심 직무 분야. 목록은 코드 `JobField`(늘릴 때 DB 변경 없음) |
| `job_field_other` | VARCHAR(30) NULL | `job_field`가 `OTHER`일 때만 짧은 분야 이름 |
| `ai_quiz_consent` | BOOLEAN DEFAULT FALSE | AI 퀴즈 처리 동의(선택). 퀴즈 만들기·주관식·서술형 AI 채점에 필요. 대화 분석 동의와 별도(자동 동의하지 않음) |
| `ai_quiz_consented_at` | TIMESTAMP(6) NULL | 마지막 동의 시각 |
| `created_at`, `updated_at` | TIMESTAMP(6) | |

### `refresh_token`

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| `id` | BIGINT PK | |
| `user_id` | BIGINT FK → `users.id` **ON DELETE CASCADE** | 탈퇴하면 세션도 삭제 |
| `session_id` | VARCHAR(36) | 로그인 한 번 = 세션 하나. 회전된 토큰은 같은 값 |
| `token_hash` | VARCHAR(64) **UNIQUE** | 토큰 원문의 SHA-256 (원문 저장 안 함) |
| `expires_at` | TIMESTAMP(6) | |
| `revoked_at` | TIMESTAMP(6) NULL | 회전·로그아웃·재사용 감지로 폐기된 시각 |

### `course`, `course_keyword`

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| `course.user_id` | BIGINT FK → `users.id` **ON DELETE CASCADE** | 소유자 |
| `course.name` / `name_key` | VARCHAR(40) / VARCHAR(80) | 이름과 중복 검사용 소문자 이름 |
| `course.semester` | VARCHAR(20) | `2026-1`·`2026-summer`·`2026-2`·`2026-winter` |
| UNIQUE `(user_id, semester, name_key)` | | 같은 사용자·학기에 대소문자만 다른 이름도 막는다 (앱 검사 + DB 제약) |
| `course_keyword` | `(course_id, sort_order)` PK, `keyword` VARCHAR(20) | `course_id` → `course.id` ON DELETE CASCADE |

### `material`

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| `user_id` | BIGINT FK → `users.id` **ON DELETE CASCADE** | 소유자. 조회는 항상 `user_id` 조건을 함께 건다 |
| `course_id` | BIGINT NULL FK → `course.id` **ON DELETE CASCADE** | 과목 없이 올린 자료는 NULL. 과목을 지우면 자료도 지운다 |
| `title` | VARCHAR(60) | |
| `original_file_name` | VARCHAR(255) | 화면 표시용 파일 이름(경로 부분을 떼고 NFC로 정리). 저장 위치에 쓰지 않는다 |
| `file_format` / `content_type` | VARCHAR(10) / VARCHAR(100) | 서버가 내용을 확인한 형식(PDF·PPTX·TXT·MD)과 그 MIME. 브라우저가 보낸 값은 저장하지 않는다 |
| `file_size` | BIGINT | 바이트 |
| `storage_key` | VARCHAR(200) NULL **UNIQUE** | 저장소 위치 `materials/{user_id}/{UUID}.{확장자}`. 원본만 지우는 보관 정책을 위해 NULL 허용 |
| `status` | VARCHAR(20) | `UPLOADED`(저장 완료·AI 분석 전) / `PROCESSING` / `READY` / `FAILED`. API는 소문자 |
| `request_key` | VARCHAR(64) NULL, UNIQUE `(user_id, request_key)` | 화면이 올리기마다 만든 요청 키. 같은 사용자·같은 키면 새로 저장하지 않고 그 자료를 돌려준다(사용자 행을 잠가 확인). 키 없이 올린 자료는 NULL |

### `file_deletion_task`

지워야 할 저장소 파일(`storage_key`), 시도 횟수, 마지막 시도 시각. 자료 행을 지우는 트랜잭션에서 함께 만들고, 커밋 뒤 파일을 지우면 행도 지운다. 실패하면 남아서 `app.storage.cleanup-retry-interval`(10분)마다 다시 지운다. 한 번에 100건, 마지막 시도가 오래된 것부터다.

## 3. ERD

처음 설계한 전체 그림이다. 지금 있는 테이블은 2번 표이고, 그림의 `material_chunk`, `concept`, `evidence`, `curriculum*`, `ai_generation`, `ai_model_judgment`, `chat_*`, `dashboard_layout`은 설계안이다. 실제로는 여러 모델 판단을 `ai_model_judgment` 대신 `analysis_*` 표로(6번 "학습 대화 개념 분석"), 숙련도 기록을 `concept` 표 없이 과목 키워드(`concept_key`)로 가리키는 `concept_mastery`로 만들었다.

```mermaid
erDiagram
    users ||--o{ refresh_token : "로그인 세션"
    users ||--o{ course : owns
    course ||--o{ course_keyword : has
    course ||--o{ material : contains
    users ||--o{ material : uploads
    material ||--o{ material_chunk : "텍스트 조각"
    course ||--o{ concept : has
    users ||--o{ conversation : imports
    conversation ||--o{ conversation_message : has
    users ||--o{ evidence : "판단 근거"
    concept ||--o{ evidence : about
    users ||--o{ concept_mastery : "숙련도(코드 계산)"
    concept ||--o{ concept_mastery : of
    material ||--o{ quiz : "만든 퀴즈"
    quiz ||--o{ quiz_question : has
    users ||--o{ quiz_submission : solves
    quiz_submission ||--o{ quiz_answer : has
    users ||--o{ curriculum : has
    curriculum ||--o{ curriculum_step : orders
    users ||--o{ ai_generation : "AI 생성 이력"
    ai_generation ||--o{ ai_model_judgment : "모델별 독립 판단"
    users ||--o{ chat_session : asks
    chat_session ||--o{ chat_message : has
    chat_message ||--o{ chat_citation : cites
    material_chunk ||--o{ chat_citation : "근거 조각"
    users ||--o{ dashboard_layout : "배치 이력"

    users {
        bigint id PK
        varchar email UK
        varchar password_hash
        varchar name
        boolean ai_analysis_consent
    }
    refresh_token {
        bigint id PK
        bigint user_id FK
        varchar session_id
        varchar token_hash UK
        datetime expires_at
        datetime revoked_at
    }
    material {
        bigint id PK
        bigint user_id FK
        bigint course_id FK
        varchar title
        varchar mime_type
        varchar storage_key "원본 위치 (자료·과목 삭제 때까지 보관)"
        varchar status
    }
    material_chunk {
        bigint id PK
        bigint user_id FK
        bigint material_id FK
        int chunk_index
        text content
        varchar embedding_model
        varchar vector_point_id "벡터 DB 점 id"
    }
    concept_mastery {
        bigint id PK
        bigint user_id FK
        bigint concept_id FK
        int score
        varchar level
        varchar formula_version
    }
    ai_generation {
        bigint id PK
        bigint user_id FK
        varchar type "summary·explainer·image·video·layout 등"
        varchar status
        varchar provider
        varchar model
        text output_text
        varchar output_storage_key
    }
    dashboard_layout {
        bigint id PK
        bigint user_id FK
        text layout_json
        varchar model
    }
```

### 장기 데이터 → 테이블 대응 (설계안)

| 필요한 데이터 | 테이블 | 메모 |
| --- | --- | --- |
| 사용자 정보 | `users` | 구현됨 |
| 과목·수강 | `course`, `course_keyword` | 구현됨 |
| 학습 기록 | `conversation`·`conversation_message`(구현됨), `quiz_submission`·`quiz_answer`(구현됨), `chat_message` | 모두 `user_id` 보유 |
| 업로드 자료 | `material`(구현됨), `material_chunk` | 형식 PDF·PPTX·TXT·MD, 20MB. 조각·임베딩은 AI 단계 |
| 개념별 숙련도 | `concept_mastery`(구현됨, 변화 기록) | 점수는 코드로 계산(`frontend-requests.md` 5-10절), `formula_version`으로 산식 변경 추적 |
| AI 분석 결과·근거 | `evidence`, `ai_generation`(type=explanation) | 근거는 코드, 설명 문장은 AI. 필드를 섞지 않는다 |
| 맞춤 커리큘럼 | 표 없음(구현됨, `domain/curriculum`) | 요청마다 퀴즈·분석·피드백·학습 기록으로 코드 규칙이 순서·이유를 계산한다 |
| AI 생성 학습자료·이미지·영상 | `ai_generation` | 파일은 `global/storage`, 테이블에는 메타데이터와 저장 키만 |
| 다중 모델 독립 판단·통합 | `analysis_model_result`·`analysis_concept_judgment`·`analysis_concept_consensus`(구현됨) | GPT·Gemini·Claude 각각의 판단과 개념별 비교를 저장한다. **핵심 차별점이라 구조를 남겨 둔다** |
| 자료 기반 질의응답 | `chat_session`, `chat_message`, `chat_citation` | 답변 근거 조각을 기록 |
| 대시보드 배치 | `dashboard_layout` | `frontend-requests.md` 4번 "학습 대시보드 동적 배치"의 저장 제안 그대로 |

## 4. 접근 권한 구조

- **모든 사용자별 데이터 테이블은 `user_id`를 가진다.** 자식 테이블(예: `quiz_answer`)도 조회 경로에서 부모를 거쳐 `user_id`를 확인한다.
- 컨트롤러는 사용자 id를 요청 본문·경로에서 받지 않고 **토큰의 `AuthUser.userId()`만 쓴다** (`@AuthenticationPrincipal AuthUser`).
- 리포지토리 조회는 `findByIdAndUserId(id, userId)`처럼 항상 소유자 조건을 함께 건다. 없으면 403이 아니라 404로 응답해 남의 데이터 존재 여부를 알리지 않는다.
- Spring Security: 공지 조회, `/api/auth/**`(가입·로그인·갱신·로그아웃·카카오), Swagger만 공개(Swagger는 운영 프로필에서 꺼 둔다). 나머지는 로그인 필요. 로그인하지 않으면 없는 주소도 401이다.
- **관리자:** `/api/admin/**`는 `ADMIN`만 열린다(`SecurityConfig`). 역할은 토큰에 넣지 않고 **요청마다 DB에서 읽는다**(`SessionValidator.findActiveRole`, 세션 확인과 같은 쿼리 한 번). 그래서 역할을 바꾸면 같은 토큰도 바로 달라진다. 규모가 커져 이 조회가 부담이 되면 캐시를 붙이거나 토큰에 역할을 넣는 방식을 검토한다(그땐 역할 변경이 토큰이 끝날 때까지 늦게 반영됨).
- 앱 DB 계정(`msg_app`)은 데이터 읽기·쓰기만 할 수 있고 테이블을 바꿀 수 없다. 테이블 변경은 마이그레이션 계정(`msg_migrator`)만 한다.

## 5. 인증 흐름

| 항목 | 방식 |
| --- | --- |
| 비밀번호 | BCrypt. 규칙은 프론트와 같은 4조건(8자 이상·영문·숫자·특수문자) + BCrypt 한도 72바이트 |
| Access Token | JWT(HS256), 15분, `sub`=사용자 id, `sid`=세션 id. 응답 본문으로 주고 프론트는 **메모리에만** 둔다 |
| Refresh Token | 256비트 난수, 14일, HttpOnly 쿠키(`Path=/api/auth`, `SameSite=Strict`, 운영 `Secure`). DB에는 SHA-256만 |
| 토큰 회전 | 갱신할 때마다 새 Refresh Token 발급, 이전 것 폐기 |
| 재사용 감지 | 폐기된 Refresh Token이 다시 오면 그 세션의 토큰을 모두 폐기 → 같은 세션의 Access Token도 즉시 401 |
| 동시 갱신 유예 | 여러 탭이 거의 동시에 갱신해도 로그아웃되지 않게 한다. 회전으로 폐기된 지 `app.auth.refresh-reuse-grace`(10초) 안이고 같은 세션에 살아 있는 토큰이 있으면 재사용으로 보지 않고 한 번 더 회전한다(먼저 받은 새 토큰도 살려 둔다). 로그아웃·재사용 감지는 세션 전체를, 탈퇴는 행을 지우므로 "세션이 살아 있음 = 회전으로 폐기됨"이라 사유 칸은 두지 않았다. 끝난 세션의 토큰은 유예 안이어도 401. 프론트는 Web Locks(`msg-auth-refresh`)로 탭끼리 갱신 차례를 지킨다 |
| 로그아웃 | 세션 폐기 + 쿠키 삭제. Access Token은 요청마다 세션이 살아 있는지 확인하므로 만료 전이라도 바로 막힌다 |
| CSRF | 인증은 Authorization 헤더라 일반 API는 CSRF 대상이 아니다. 쿠키를 쓰는 `/api/auth/login·refresh·logout`은 `SameSite=Strict` + `X-Requested-With: XMLHttpRequest` 헤더 필수 |
| CORS | 허용 출처는 설정값(`app.cors.allowed-origins`). 개발·배포 모두 같은 출처(프록시·rewrite)라 평소엔 쓰이지 않는다 |
| 반복 로그인 실패 | 같은 이메일+IP 15분에 5회 → 15분 잠금(429), 같은 IP 50회 → 잠금, 같은 이메일 15분에 10회 → 10분 잠금(성공하면 초기화). 메모리 저장(서버 1대 기준) |
| 계정 존재 노출 | 로그인 실패 문구를 하나로 통일, 없는 계정도 BCrypt 비교를 수행해 응답 시간을 맞춘다 (회원가입의 이메일 중복 409는 요구사항상 알린다) |

탈퇴 뒤 재가입 제한·가입 봇 확인(Turnstile)·카카오 로그인 흐름은 `docs/backend-guide.md` 1절.

알려진 한계

- 동시 갱신 유예 시간 안에는 회전 직후 훔친 토큰도 재사용으로 잡히지 않는다(유예를 10초로 짧게 둔 이유).
- 폐기·만료된 `refresh_token` 행을 지우는 정리 작업이 아직 없다.
- 로그인 실패 기록은 메모리에 있어 서버를 여러 대 띄우면 공유되지 않는다(운영은 EC2 한 대라 지금은 해당 없음).

## 6. 벡터 DB 확장 방식 (설계안, 코드 없음)

### 패키지 자리

```
global/
├── llm/          LlmClient (제공사별 구현 + mock). 여러 모델 독립 판단 → 통합
├── embedding/    EmbeddingClient (임베딩 모델 미결)
├── vector/       VectorStore 인터페이스 — upsert, search(filter), deleteByMaterial, deleteByUser
│                 구현: PgVectorStore(pgvector, 확정) — 구현체는 인터페이스 뒤에 둔다
└── storage/      FileStorage (로컬 디스크, 다른 저장소는 구현 추가)
domain/
├── material/     업로드 → 텍스트 추출 → 조각 나누기(material_chunk) → 임베딩 → VectorStore.upsert
└── chatbot/      질문 → VectorStore.search → DB에서 소유권 재확인 → LLM 답변 + chat_citation
```

### ID 연결과 소유권 확인

1. 자료 조각은 **`material_chunk`에 먼저 저장**하고, 벡터 DB 점(point) id는 `material_chunk.id`(또는 저장한 `vector_point_id`)로 맞춘다.
2. 점의 payload에는 검색 필터용으로 `user_id`, `material_id`, `course_id`, `embedding_model`만 넣는다 (본문·개인정보는 넣지 않는다).
3. 검색은 `user_id = 로그인 사용자`로 필터한 뒤, 돌아온 조각 id로 **`WHERE id IN (...) AND user_id = :me`로 다시 조회**한다. 없거나 소유자가 다르면 버린다. **벡터 DB의 `user_id`는 검색 범위를 줄이는 용도일 뿐 권한 판단에 쓰지 않는다.**

### 삭제 연쇄

| 사건 | DB 행 | 벡터 | 파일 |
| --- | --- | --- | --- |
| 자료 삭제 (구현됨) | `material` 삭제 → 그 자료로 만든 `quiz`(문제·제출 기록 포함)·`material_concept`·`material_summary`·`concept_study_progress`와 나중에 붙을 `material_chunk`는 FK ON DELETE CASCADE로 연쇄 삭제. 숙련도는 읽을 때 남은 근거로 다시 계산한다 | `deleteByMaterial(materialId)` (벡터 단계) | 원본 파일: `file_deletion_task`로 커밋 뒤 삭제 |
| 과목 삭제 (구현됨) | 그 과목의 `material`을 앱이 먼저 지우고(파일 삭제 작업을 남기려고) `course` 삭제. 과목 없는 자료·다른 과목 자료는 남는다. FK CASCADE는 마지막 안전장치 | 자료마다 위와 같음 | 그 과목 자료의 원본 파일 |
| 과목 삭제 → 가져온 대화 (구현됨) | 그 과목의 `conversation`을 FK `ON DELETE CASCADE`로 삭제(조각·메시지도 연쇄). 파일이 없어 앱이 따로 지우지 않는다 | 해당 없음 | - |
| 대화 삭제 (구현됨, `DELETE /api/conversations/{id}`) | `conversation` 삭제 → 조각·메시지 연쇄. 나중에 붙을 근거도 FK CASCADE로 | 해당 없음 | - |
| 대화 한 건 삭제 → 분석 (구현됨) | 그 대화를 쓴 `analysis_run` 전체를 앱이 먼저 삭제(`AnalysisCleanup`, 모델이 쓴 이유에 대화 내용이 담길 수 있어서). 모델 결과·판단·근거·비교는 연쇄 삭제, 피드백의 `analysis_run_id`는 NULL | 해당 없음 | - |
| AI 대화 분석 동의 철회 (구현됨, `PATCH /api/users/me/consents`) | 그 사용자의 `conversation`(조각·메시지 연쇄)과 `conversation_import`(받은 요청 연쇄)를 동의 변경과 같은 트랜잭션에서 삭제. 과목·자료는 남는다. 그 사용자의 `analysis_run`도 모두 삭제(모델 결과·판단·근거·비교 연쇄). 학습 피드백(`concept_feedback`)은 사용자가 쓴 기록이라 남긴다(미결: 철회 때 함께 지울지). 사용자 행을 잠가 같은 사용자의 대화 가져오기·분석과 차례로 처리한다. 숙련도 기록(`concept_mastery`)은 `analysis_run`에 CASCADE로 달려 함께 지워진다 | 해당 없음(대화는 임베딩하지 않는 안) | - |
| 자료 삭제 → 핵심 개념 (구현됨) | `material_concept`가 FK `ON DELETE CASCADE`로 함께 삭제(근거 문장은 자료 원문이라 남기지 않는다) | 해당 없음 | - |
| 탈퇴 (구현됨, `DELETE /api/users/me`) | 비밀번호(카카오로만 가입한 계정은 확인 문구) 재확인 → 사용자 행 잠금 → 마지막 관리자면 409 → 그 사용자 자료의 `storage_key`를 `deleteAfterCommit`으로 넘기고 → `users` 삭제(모든 자식 행 `ON DELETE CASCADE`: 세션·과목·자료·개념·퀴즈·평가·제출·대화·분석. `user_ai_call_daily`는 FK 없이 `WithdrawalService`가 직접 지움). 공지 `author_id`는 NULL. 탈퇴 뒤 예전 access token은 사용자가 없어 401, refresh 토큰 행이 없어 갱신 401 | `deleteByUser(userId)` (벡터 단계) | 그 사용자 자료의 원본 파일(커밋 뒤) |

- 벡터 DB·파일 삭제는 DB 트랜잭션 밖이라 실패할 수 있다. 파일은 **구현됨**: `FileCleanupService.deleteAfterCommit`이 같은 트랜잭션에 `file_deletion_task`를 남기고 커밋 뒤 지운다. 롤백되면 작업 행도 사라져 파일이 그대로 남고(DB가 가리키는 파일이 먼저 사라지지 않음), 삭제에 실패하면 작업 행이 남아 다시 시도한다. 벡터 삭제도 같은 작업 목록에 붙이면 된다.
- 올리기는 반대 순서다: 검사 → 파일 저장 → DB 행 저장. DB 저장이나 커밋이 실패하면 방금 저장한 파일을 지우고(트랜잭션 동기화 `afterCompletion`), 그것도 실패하면 `file_deletion_task`로 넘긴다.

### 가져온 AI 대화 (구현됨)

| 테이블 | 내용 |
| --- | --- |
| `conversation_import` | 가져오기 작업. 프론트가 "보내기"마다 만든 UUID(`client_import_id`)와 전체 요청 수. 요청을 모두 받으면 `COMPLETED` |
| `conversation_import_request` | 받은 요청 번호. 같은 번호를 다시 받으면 저장하지 않고 같은 결과를 돌려준다 |
| `conversation` | 대화 하나. `UNIQUE(user_id, source, client_id)`라 같은 대화는 한 번만 저장한다(다른 과목으로 다시 보내도 처음 과목 유지). `import_id`는 이 대화를 마지막으로 보낸 작업 |
| `conversation_part` | 받은 조각 번호(조각 없이 온 대화는 1번). 조각이 순서와 상관없이 여러 요청으로 와도 이어 붙인다 |
| `conversation_message` | 메시지. 순서는 `(part_index, seq)`. 20,000자가 넘는 메시지는 프론트가 나눠 보내고 `continued`로 이어짐을 표시한다 |

- **분석에 쓰는 조건:** 사용자가 지금 AI 대화 분석에 동의했고, 대화의 `import_id` 작업이 `COMPLETED`이고, 조각을 모두 받은 대화(`ConversationRepository.findAnalyzableInCourse`). 일부 요청만 성공한 작업의 대화는 지우지 않고 남기되 분석에서 뺀다.
- 끝나지 않은 작업의 대화를 새 작업에서 다시 보내면 그 대화를 새 작업으로 옮긴다(새 작업이 끝나면 분석 대상).
- 이미 다 받은 대화를 다르게 나눠 다시 보내면 중복으로 보고 건너뛴다. 다 받지 못한 대화를 다르게 나눠 보내면 422로 거절한다.
- 한도: 요청 2MB(`app.conversation-import.max-request-size`, 본문을 읽기 전에 `Content-Length`로 확인), 요청당 대화 50개, 메시지당 20,000자, 제목 500자. 대화당 메시지 수는 제한하지 않는다(분석 비용 기준 한도는 LLM 단계에서 정한다).
- TODO(미결): 끝나지 않고 버려진 작업과 그 대화를 언제 정리할지, 이미 가져온 대화가 외부 서비스에서 길어졌을 때(같은 id, 메시지 추가) 새 메시지를 받을지.

### 학습 대화 개념 분석 (구현됨)

흐름(`AnalysisService`):
1. **준비 (트랜잭션):** 사용자 행을 잠그고 동의·과목 소유·키워드·진행 중 분석·24시간 횟수(`app.analysis.daily-run-limit`)를 확인한다. `findAnalyzableInCourse`(동의 + 가져오기 완료 + 조각 모두 받음)로 대화를 읽고, `AnalysisInputBuilder`가 보낼 글을 만든 뒤 `analysis_run`(RUNNING)과 쓴 대화를 저장하고 커밋한다.
2. **모델 호출 (트랜잭션 밖):** 설정된 모델마다 같은 지시문(`AnalysisPrompt`, `prompt_version`)을 동시에 보낸다. 다른 모델의 판단은 넣지 않는다. 시간 초과·429·5xx는 `app.llm.max-retries`만큼 다시 부른다.
3. **저장 (트랜잭션):** 다시 사용자 행을 잠그고 동의를 확인한다. 그 사이 철회하거나 쓴 대화를 지웠으면 결과를 버리고 409. 모델마다 `analysis_model_result`(원본 `raw_output`, 토큰 수, 시도 횟수, 걸린 시간)를 남기고, 검증한 판단·근거와 개념별 비교를 저장한다.

보내는 글 줄이기: 과목 키워드가 들어간 메시지와 앞뒤 `context-window`개만(키워드 찾기는 `global/common/TermMatch`: 대소문자 무시, 영문 키워드는 낱말 경계에서만, 한글이 든 키워드는 부분 문자열. 프론트 대화 고르기 `filter.ts`와 같은 규칙), 메시지 하나는 `max-message-chars`까지, 전체는 `max-input-chars`까지(최근 대화부터. 뒤에 담을 대화가 남아 있으면 대화 하나는 남은 자리의 절반까지, 넘치는 대화는 빼지 않고 최근 메시지부터 메시지 단위로 담고 빠진 수를 표시). 대화는 가져올 때 이미 가린 글이다. TODO: 같은 메시지 안에 섞인 사생활 이야기는 걸러지지 않는다.

검증(`ModelOutputParser`): 개념은 과목 키워드만, 상태는 4가지만, 근거 메시지는 이번에 보낸 것이고 `user_*` 근거는 사용자 메시지·`ai_explanation`은 AI 메시지여야 한다(아니면 버리고 `dropped_evidence_count`). 이해·부분 이해·이해 부족인데 사용자가 쓴 근거가 없으면 비교에는 판단 근거 부족으로 쓰고(`status`, `adjusted_reason`) 모델이 보고한 값은 `reported_status`에 남긴다. 근거 부족을 이해 부족으로 바꾸지 않는다.

비교(`ConsensusCalculator`): 판단한 모델 수(`judged_count`)와 같은 판단 수(`agree_count`)로 `UNANIMOUS`/`MAJORITY`/`DISAGREEMENT`/`SINGLE_MODEL`/`NO_RESULT`. 실패·형식 오류·미설정 모델과 개념을 빠뜨린 모델은 판단한 수에 넣지 않는다. 정확도·숙련도가 아니다.

학습 피드백(`concept_feedback`): 과목·개념마다 하나(UNIQUE). PUT으로 남기거나 바꾸고 DELETE로 취소. AI 결과·숙련도는 바꾸지 않고, 추천 순서(`studyOrder`: 더 공부할래요가 맨 앞, 숙련도가 나온 개념은 보완 필요 → 보통 · 강점은 맨 뒤, 숙련도가 근거 부족이면 모델 판단 순 이해 부족 → 부분 이해 → 의견 불일치 → 근거 부족 → 이해)와 확인 퀴즈 권유만 바뀐다.

AI 모델 설정: 키·모델 이름은 환경변수(`OPENAI_API_KEY`·`OPENAI_MODEL`, `ANTHROPIC_API_KEY`·`ANTHROPIC_MODEL`, `GEMINI_API_KEY`·`GEMINI_MODEL`)로만. 하나라도 없으면 미설정(호출하지 않음).

제공사·국가(국외 이전)·보관 기간은 개인정보 처리방침 7·8번, 학습 미사용 조건은 9번에 있다. 제공사를 바꾸면 같은 PR에서 처리방침도 고친다.

숙련도는 분석 결과와 퀴즈 결과로 `MasteryCalculator`가 계산한다(산식 `frontend-requests.md` 5-10절, 기록 `docs/backend-guide.md` 8절).

TODO(미결):
- 비용 한도 숫자(`application.yaml`의 임시값).
- 숙련도의 대화 신호를 메시지 단위로 셀지(지금은 근거 메시지가 있는 대화 수만큼 센다).

### 퀴즈·학습 모드 (구현됨, `domain/quiz`)

객관식·주관식·서술형 문제, 학습 모드 3가지, AI 퀴즈 만들기, AI 채점(점수는 코드). 풀기 전 응답에는 정답 필드가 아예 없다. API 계약은 `frontend-requests.md` "퀴즈", 동작 흐름은 `docs/backend-guide.md` 5절.

| 구분 | 시험 대비 `EXAM_PREP` | 자기개발 `SELF_DEVELOPMENT` | 업무 활용 `WORK` |
| --- | --- | --- | --- |
| 문제 초점 (지시문 `QuizPrompt`) | 핵심 개념 정의·원리·차이·적용. 시험 범위 안. 출제 가능성은 추정(출제 보장 표현은 검증에서 거절) | 자기 말로 설명·비교·새 상황 적용·연관 분야, 기초 → 응용 → 연관 | 직무 상황(`scenario`)·역할(`work_role`)을 주고 해결 방법 설명. 기본 유형은 서술형 |
| 결과 화면 (`QuizAssessor`, 코드) | 총점·유형별·개념별, 보완 개념 다시 풀기 | 다음 단계 준비(ready/not_ready/needs_check) + AI 제안(`quiz_suggestion`, 실제 결과와 따로) | 평가 기준별 결과·AI 피드백(잘한 점·빠진 점·개선·실무 고려)·참고 모범 답안 |

- **만들기 (`QuizGenerationService`):** AI 퀴즈 처리 동의(`ai_quiz_consent`, 대화 분석 동의와 별도)가 있어야 한다. 설정 순서(`app.quiz.generation-providers`)에서 설정된 첫 모델 하나만 부르고 실패·형식 오류면 다음 모델로 넘어간다. 외부로는 과목 이름·개념(과목 키워드)·적은 시험 범위·직무 분야와 코드가 요약한 개념별 참고 상태(최근 대화 분석 다수 의견, 지난 퀴즈 점수, 내 피드백)만 보낸다. **대화 원문은 보내지 않는다.** 대화 분석에서 나온 개념 상태는 대화 분석에도 동의한 경우에만 보낸다. 자료 본문 발췌는 운영 설정(`app.material-content.enabled`, 기본 꺼짐)과 요청마다 확인이 있을 때만 보낸다. 유형별 문제 수는 코드가 정하고(`QuizTypePlan`), `QuizGenerationParser`가 문제 수·유형별 수·객관식 정답 하나·보기 중복·주관식 허용 답·서술형 기준 2~6개(배점 2~5)·모범 답안·업무 상황·개념 범위를 검증해 하나라도 틀리면 저장하지 않는다(502). 요청 기록 `quiz_generation`은 `(user_id, request_key)` UNIQUE로 같은 요청을 한 번만 만든다.
- **채점 (`QuizService`·`AnswerGradingService`):** 객관식은 코드. 주관식은 정규화(NFKC·대소문자·공백·일부 기호) 후 허용 답과 같으면 코드(`MATCH`), 다르면 AI 의미 판단. 서술형은 채점 기준마다 AI가 met/partial/not_met만 고르고 점수는 코드(충족 = 배점, 부분 = 배점/2 내림). AI 판단은 **설정된 모델 모두(최대 3개)**가 따로 하고 과반 의견을 쓴다. 과반이 없으면 `NEEDS_REVIEW`(점수에 넣지 않음), 모델 하나만 판단하면 `SINGLE_MODEL`로 표시해 "추가 확인 필요". 모델 없음·동의 없음(이때는 보내지 않으니 개인정보 검사도 하지 않는다)·24시간 한도·호출 실패면 채점 완료로 치지 않고 `PENDING`으로 저장하고 `POST .../submissions/{id}/grading`으로 다시 채점한다. AI로 보낼 답에 개인정보 패턴(IP는 공인 주소만, `PersonalInfoDetector.containsPersonalInfoExceptIp`)이 있으면 422로 돌려보내고 저장하지 않는다.
- **비용·시간·소유권:** 24시간 만들기 요청·AI 채점 실행(`quiz_grading_run`)·실제 모델 요청(`quiz_ai_call.attempts` 합) 세 겹 상한을 `users` 행을 잠근 같은 트랜잭션에서 확인·예약한다. 만들기·채점은 100초 예산 안에서만 기다리고, 저장 전에 사용자 행을 잠근 채 기록(`deadline_at`)이 아직 RUNNING·마감 전인지 확인해 늦은 결과는 버린다. 성공·실패·예외 모두 `finally`에서 RUNNING을 끝내고, 재시작으로 남은 RUNNING은 다음 요청이 마감을 보고 TIMED_OUT으로 정리한다. 자세한 동작은 `docs/backend-guide.md` 4·5절.
- **모의시험(`quiz.mock_exam`):** 시험 대비 모드에서만, 20문제까지, 범위 전체를 고르게. 풀기·채점·결과는 퀴즈와 같다(시간 제한 없음, 화면에 푼 시간만 표시).
- **분석과의 연결 (`QuizStatsService`):** 과목의 퀴즈마다 가장 최근 제출로 개념별 문항 수·점수를 코드로 센다(`GET /api/quizzes/concept-stats`, 학습 분석 응답 `concepts[].quiz`). AI 대화 분석·모델 비교·사용자 피드백과 섞지 않고 나란히 둔다. "이미 알아요"를 남긴 개념은 그 뒤에 푼 문제로 `confirmation`(confirmed/not_confirmed/needs_check/not_taken)을 정한다. 피드백 버튼만으로는 아무 값도 바뀌지 않는다. 숙련도는 이 결과를 근거로 `MasteryCalculator`가 계산한다.
- **표:** 새 표는 모두 부모에 `ON DELETE CASCADE`(`quiz_generation.quiz_id`만 `SET NULL`, `quiz_ai_call`도 기록이 지워질 때 연결만 끊는다).
- **맞춤 학습 순서 (`domain/curriculum`, 표 없음):** `GET /api/curriculum/courses/{id}`가 개념마다 퀴즈 결과(채점 끝난 답만)·최근 대화 분석 다수 의견·내 피드백을 나란히 보고 코드 규칙으로 단계와 순서를 정한다: 더 공부할래요 → 퀴즈 보완(득점률 < 60%) → 대화 분석 이해 부족·부분·불일치(퀴즈 근거 없음) → 추가 확인 필요(대기·확인 필요, 2문제 미만, 이미 알아요 미확인, 대화만 이해) → 근거 없음 → 다음 단계 준비(≥ 80%). 단계마다 이유 문장과 행동(복습·확인·첫 퀴즈, 과목 자료, 다음 개념)을 준다. AI 다음 개념 제안(`quiz_suggestion`)은 따로 `aiSuggestions`로 준다. 4단계 흐름(`flow`)은 `frontend-requests.md` 5-9-1·5-9-2절.
- **사전·사후평가·자료 핵심 개념:** 평가는 퀴즈 행(`assessment_kind` PRE/POST, `pre_assessment_id`)이고, 사후평가 문제는 새로 만든 것이라 같은 문제의 재응시가 아니다. 핵심 개념(`material_concept`)은 AI 후보 중 이름과 근거 문장이 본문에 실제로 있는 것만 저장하고 다시 뽑으면 바꾼다. 비교 기준·본문 읽기 범위·전송 조건은 `frontend-requests.md` 5-9절과 `docs/backend-guide.md` 6절.
- **아직 없는 것:** 모의시험 시간 제한·시험 단위 묶음, 스캔 PDF 글자 인식(OCR), 모델별 서술형 판단 원문 보관(지금은 기준별 다수 의견·근거 하나만 저장), 사람이 "확인 필요" 답을 직접 확정하는 기능.

### 업로드 원본 보관 (일부 미결)

- 원본은 AI 분석(글 뽑기·요약·퀴즈)에 다시 쓰므로 **올린 직후 지우지 않고, 자료나 그 과목을 지울 때까지 보관한다.** 다른 사용자와 공유하지 않는다.
- 저장 위치는 `app.storage.local.root`(환경변수 `STORAGE_LOCAL_ROOT`, 기본 `backend/uploads`, `.gitignore`에 있음). 운영은 서버를 다시 배포해도 지워지지 않는 위치로 지정한다.
- **TODO(미결):** 원본의 장기 보관 기간과 자동 삭제(예: 글 뽑기·분석이 끝난 뒤 N일 지나면 원본만 지우고 `storage_key`를 NULL로). 정해지면 개인정보 처리방침(`PrivacyPage.tsx` 4번)도 같은 PR에서 고친다.

## 7. AI 분석·RAG와의 연결

- **숙련도:** `evidence`(대화 분류 신호·퀴즈 정오) → 점수 계산 클래스(`MasteryCalculator`, 가중치 설정값, 산식 `frontend-requests.md` 5-10절) → `concept_mastery`(변화 기록). LLM은 `evidence`와 점수를 받아 설명만 쓴다(`aiExplanation`).
- **다중 모델 (구현됨):** 같은 입력을 GPT·Claude·Gemini `LlmClient`에 따로 보내 각 결과를 `analysis_model_result`·`analysis_concept_judgment`에 저장하고, 비교 규칙(코드)이 `analysis_concept_consensus`를 만든다(설계안의 `ai_model_judgment` 대신). 위 "학습 대화 개념 분석" 참고.
- **RAG 질의응답:** 6번 흐름으로 근거 조각을 찾고, 답변과 함께 `chat_citation`에 근거를 남겨 화면에 출처를 보여 준다.
- **맞춤 설명서·이미지·영상:** 약점 개념 → 관련 조각 검색 → 생성 요청 → `ai_generation`에 상태·모델·결과 위치 저장. 파일은 `global/storage`.
- 모든 AI 호출은 로그인 사용자의 `user_id` 범위 데이터만 입력으로 쓴다.

## 8. 로컬 PostgreSQL 설정

새 컴퓨터 세팅 전체 순서와 막힐 때 대처는 [`docs/setup.md`](setup.md)에 있고, 아래는 요약이다.

```bash
cd backend/db
POSTGRES_PASSWORD='관리자비밀번호' docker compose up -d   # pgvector/pgvector:pg16 (127.0.0.1:5432에만 열림). Docker 대신 직접 설치해도 된다(pgvector 필요)
cd ..
./db/setup-local-postgres.sh   # 관리자 비밀번호 + 새 계정 비밀번호 입력 → DB·계정·vector 확장 생성 → backend/.env 생성
./gradlew bootRun              # 처음 실행할 때 Flyway가 msg에 테이블을 만든다
```

- 스크립트는 `msg`, `msg_test` DB와 `msg_migrator`(DDL, DB 소유자), `msg_app`(읽기·쓰기만) 계정을 만든다. 이미 있으면 아무것도 바꾸지 않고 멈춘다.
- 일반 DataSource는 `msg_app`, Flyway는 `msg_migrator`를 쓴다 (`application-local.yaml`).
- `vector` 확장은 슈퍼유저만 만들 수 있어 스크립트가 미리 설치한다. Flyway의 `db/vector` 마이그레이션은 `IF NOT EXISTS`라 그대로 통과한다.
- 원격 공유 DB를 쓸 때는 5432를 공인망에 열지 말고 VPN 사설 주소 + SSL로 접속하며, 주소·비밀번호는 `backend/.env`로만 관리한다.

### 테스트 전용 DB (`msg_test`)

`./gradlew pgTest`는 같은 테스트를 실제 PostgreSQL에서 돌린다. 테스트는 매번 회원·세션 행을 지우므로 **서비스 DB(`msg`)와 분리한 `msg_test`에서만** 돈다. `msg_test`는 위 스크립트가 함께 만든다. 다른 주소를 쓰려면 `TEST_DB_URL`을 지정한다.

- Gradle이 시작 전에 DB 이름이 `_test`로 끝나는지 확인하고, 테스트 코드(`TestDatabaseGuard`)가 스프링이 뜨기 전에 한 번 더 확인한다. 둘 다 통과하지 못하면 DB에 접속하지 않고 멈춘다.

### psql에서 확인할 SQL

```sql
\c msg
\dt                                                     -- users, refresh_token, user_*, withdrawn_account, email_code, notice, course*, material*, file_deletion_task, conversation*, analysis_*, concept_*, quiz*, ai_daily_usage, flyway_schema_history
SELECT version, description, success, installed_on FROM flyway_schema_history ORDER BY installed_rank;
\d users                                                -- uk_users_email UNIQUE
SELECT extname, extversion FROM pg_extension;            -- vector
SELECT id, email, name, ai_analysis_consent, created_at FROM users;   -- password_hash는 조회하지 않아도 된다
SELECT id, user_id, session_id, expires_at, revoked_at FROM refresh_token ORDER BY id;  -- token_hash는 원문이 아니다
SELECT * FROM notice ORDER BY created_at DESC;
```
