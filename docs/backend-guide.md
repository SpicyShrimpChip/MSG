# 백엔드 기능 안내

`backend/CLAUDE.md`에서 옮긴 자세한 흐름이다. 지켜야 할 규칙은 `backend/CLAUDE.md`에 있고, 이 문서는 기능이 어떻게 동작하는지를 적는다. 테이블·설계 전체는 `docs/backend-design.md`, 프론트와 맞춘 API 계약은 `docs/frontend-requests.md`. 코드와 다르면 코드를 기준으로 이 문서를 고친다.

## 1. 인증·계정

- **Refresh Token 재사용 유예:** 회전된 지 `app.auth.refresh-reuse-grace`(10초) 안이고 세션이 살아 있으면 탭 여러 개의 동시 갱신으로 보고 다시 발급한다(`RefreshTokenService.isRotatedWithinGrace`).
- **탈퇴 뒤 30일 재가입 제한**(`RejoinRestriction`, `app.rejoin`, `withdrawn_account`): 탈퇴 트랜잭션에서 정규화한 이메일의 HMAC-SHA256(키 `REJOIN_HASH_SECRET`)과 재가입 가능 시각만 남기고(이메일 원문·users 연결 없음), 가입할 때 기간 안이면 409, 기간이 지난 기록은 주기 작업이 지운다. 키가 없으면 기록도 확인도 하지 않는다.
- **이메일 인증 코드**(`EmailCodeService`·`EmailCodeMailer`, `app.email-code`, `email_code`): 가입 인증·비밀번호 재설정용 6자리 코드. BCrypt 해시만 저장하고, 같은 이메일·용도는 가장 최근 코드 하나만 쓰며 한 번 쓰면 끝이다. 10분, 5번 틀리면 맞는 코드도 받지 않는다. 확인(`verify`)은 호출한 쪽과 따로 커밋해(`REQUIRES_NEW`) 호출한 쪽이 예외로 되돌려도 틀린 횟수가 남는다. 같은 이메일·용도로 60초 간격, 24시간 5통(429). 코드 저장이 끝난 뒤 트랜잭션 밖에서 메일을 보내고, 보내지 못하면 그 코드를 지우고 503. 24시간이 지난 줄은 주기 작업이, 탈퇴하면 그 이메일의 줄을 바로 지운다.
- **이메일 가입 인증**(`SignupEmailVerification`, `app.email-verification.signup`=`SIGNUP_EMAIL_VERIFICATION`, 기본 꺼짐): 켜고 메일 기능도 켜져 있으면(`EmailVerificationPolicy`) 가입 전에 `POST /api/auth/signup/code`로 받은 코드를 `emailCode`로 보내야 가입된다. 코드를 보내기 전에 이미 가입한 이메일·재가입 제한(409)을 막고, 가입 요청은 입력 오류(`AuthService.checkSignup`)를 코드 확인보다 먼저 막아 코드를 버리지 않는다. 화면은 `GET /api/auth/email-features`로 켜졌는지 안다. `users.email_verified_at`(V8)은 코드로 가입·비밀번호 재설정·카카오·구글 가입과 연결 때 채운다. 실제 메일이 받은편지함에 오는 것을 확인한 뒤에 켠다(SES 샌드박스면 등록한 주소로만 간다).
- **로그인 때 한 번 이메일 확인**(`AuthService.login`, `app.email-verification.login`=`LOGIN_EMAIL_VERIFICATION`, 기본 꺼짐): 켜고 메일 기능도 켜져 있으면 `email_verified_at`이 없는 비밀번호 계정은 비밀번호가 맞아도 로그인하지 않고 `emailVerificationRequired: true`를 준다(쿠키·세션 없음). 그때 가입한 이메일로 `LOGIN` 코드를 보내고(이미 보낸 코드가 간격 안이면 새로 보내지 않는다), 같은 이메일·비밀번호와 `emailCode`로 다시 로그인하면 확인을 기록하고 로그인한다. 다시 받기는 `POST /api/auth/login/code`(비밀번호 다시 확인). 메일 서버가 실패하면 확인 없이 로그인시키고 다음에 다시 묻는다(메일 장애로 기존 회원이 못 들어오지 않게). 카카오·구글 연결(`loginWithProvenEmail`)은 제공사가 확인한 이메일이라 묻지 않는다. 남의 이메일로 먼저 가입한 계정은 코드를 받을 수 없어 들어가지 못하고, 이메일 주인은 비밀번호 재설정으로 계정을 되찾는다. 이미 로그인된 세션은 끊지 않는다.
- **비밀번호 재설정**(`PasswordResetService`, `POST /api/auth/password-reset/code`·`/password-reset`): 코드는 비밀번호가 있는 계정에만 보내고, 없는 이메일·소셜로만 가입한 계정도 같은 응답이다(코드 줄도 만들지 않는다). 메일이 꺼져 있으면 가입 여부와 상관없이 503. 새 비밀번호 규칙·확인 불일치는 코드를 확인하기 전에 막아 코드를 쓰지 않는다. 바꾸면 그 계정의 Refresh Token을 모두 폐기하고(모든 기기 로그아웃), 그 이메일의 로그인 잠금을 푼다(IP 기준은 그대로). 같은 IP의 코드 요청은 `EmailCodeRequestLimiter`(`app.auth.email-code-request`, 1시간 10번, 서버 메모리)로 제한한다.
- **코드 남은 시간**(`EmailCodeTiming`): 코드 보내기 세 곳(`signup/code`·`login/code`·`password-reset/code`)과 로그인의 `emailVerificationRequired` 응답(`emailCode`)은 `expiresInSeconds`(코드 유효 시간)·`resendAfterSeconds`(다시 받기까지)를 준다. 화면은 이 값으로 타이머를 세고 10분·60초를 직접 쓰지 않는다. 로그인에서 이미 보낸 코드가 있으면 그 코드 기준으로 남은 시간을 주고, 비밀번호 재설정은 계정이 있는지 드러나지 않게 늘 새 코드 기준 값을 준다.
- **메일 발송**(`global/mail`, `SmtpEmailSender`): SMTP(운영은 SES 시드니, `spring.mail.*`·`app.mail.from`). `MAIL_HOST`나 `MAIL_FROM`이 비면 꺼진다(`EmailSender.enabled()`). 본문은 글자와 HTML을 함께 보낸다(HTML 틀은 `resources/mail/`, 값은 HTML 이스케이프, 로고는 프론트 `public/email/msg-logo.png`를 불러온다). 받는 주소·본문을 로그에 남기지 않는다. `app.mail.log-only`(local 프로필 기본 true, 운영은 false로 고정)는 보내지 않고 로그에 남긴다. 통합 테스트는 `RecordingEmailSender`가 모아 두고 실제로 보내지 않는다.
- **회원가입 봇 확인:** Cloudflare Turnstile(`SignupBotCheck`, `app.turnstile`). 비밀 키(`TURNSTILE_SECRET_KEY`)가 없으면 확인하지 않고(로컬·테스트), 운영 프로필은 `required: true`라 키가 없으면 서버가 뜨지 않는다. 확인 서버에 닿지 못하면 가입을 막는다(503). 같은 IP의 가입 시도는 `SignupAttemptLimiter`(`app.auth.signup-attempt`, 1시간 10번, 이메일 가입·카카오 가입 마무리 합계, 서버 메모리)로 제한한다.

### 소셜 로그인 (카카오·구글)

`SocialAuthController`·`SocialLoginService`, 제공사마다 `SocialOAuthClient` 구현(`KakaoClient`·`GoogleClient`), 설정 `app.oauth.kakao`·`app.oauth.google`·`app.frontend`. 계약은 `docs/frontend-requests.md` 5-11절. 제공사를 더하려면 `SocialProvider`에 값을, `SocialOAuthClient` 구현과 설정을 더하고 `SecurityConfig` 공개 주소에 시작·콜백을 적는다(마이그레이션은 필요 없다).

- 브라우저가 `/api/auth/{kakao|google}/start` → 제공사 → `/api/auth/{kakao|google}/callback`으로 직접 이동하고, 끝나면 화면으로 302.
- state는 `msg_oauth_state_<state>` 쿠키(탭마다 따로, SameSite=Lax, 10분, 한 번만, Path는 제공사별 `/api/auth/kakao`·`/api/auth/google`)로 확인하고 맞지 않으면 제공사를 부르지 않는다. 돌아갈 경로는 `ReturnTo.sanitize`(사이트 안 경로만).
- 연결된 제공사 회원번호면 로그인한다. 한 사용자에 제공사마다 하나씩(카카오 하나·구글 하나) 연결할 수 있다.
- 제공사가 **확인한** 같은 이메일의 비밀번호 회원이면 **자동 연결하지 않고** 같은 서명 쿠키를 주고 연결 확인 화면으로 보내 그 계정의 비밀번호를 확인한 뒤(`POST /api/auth/social/link`, 로그인과 같은 시도 제한) 연결한다(비밀번호 가입은 이메일 주인을 확인하지 않아 남이 미리 만든 계정일 수 있다).
- 처음 온 사용자는 **DB에 쓰지 않고** 서명한 가입 마무리 쿠키(`msg_social_signup`, JWT aud=social-signup, 10분)만 주고 약관 동의(`POST /api/auth/social/signup`) 때 계정과 `user_social_account`(회원번호만)를 만든다(카카오 정책: 가입 전 저장 금지, 구글도 같게).
- 같은 이메일 계정이 비밀번호 없이 다른 소셜로만 가입했으면 계정 주인을 확인할 방법이 없어 `link_conflict`로 막는다.
- 소셜로만 가입한 계정은 `password_hash`가 NULL이라 비밀번호 로그인은 없는 계정과 같게 실패하고, 탈퇴는 확인 문구 "탈퇴"로 한다.
- 탈퇴가 커밋되면 카카오 연결 끊기(unlink, 어드민 키)를 부르고 실패해도 탈퇴는 되돌리지 않는다(트랜잭션 콜백이 아니라 컨트롤러가 서비스 반환 뒤에 부른다: `afterCommit`은 DB 연결을 반납하기 전이다).
- 콜백에서 가입을 거절할 때(이메일 없음·확인 안 된 이메일·같은 이메일 계정 충돌·재가입 제한)도 동의 순간 이미 생긴 제공사 쪽 연결을 정리한다(`SocialAuthController.handleOrDiscard` → `SocialOAuthClient.discard`: 카카오는 회원번호로 연결 끊기, 구글은 받은 토큰 폐기. 실패해도 안내는 같음). 가입 마무리 화면에서 그냥 나간 경우는 서버에 남는 것이 없어 정리하지 않는다.
- 구글: 범위는 openid·email·profile, 사용자 정보는 userinfo의 `sub`·`email`·`email_verified`·`name`. 계정 고르기 화면(`prompt=select_account`)을 늘 띄운다. 토큰을 저장하지 않아 **탈퇴 때 구글 연결은 서버가 끊을 수 없고** 연결 기록만 지운다(처리방침에 "구글 계정 설정에서 해제"로 안내).
- 키(`KAKAO_*`·`GOOGLE_*`)가 없는 제공사는 버튼 목록(`/api/auth/social/providers`)에서 빠지고 시작 주소는 `socialError=unavailable`.

## 2. 자료 올리기

- 선택 `requestKey`(64자까지, `material.request_key`, UNIQUE `(user_id, request_key)`)를 받는다. 같은 사용자·같은 키면 사용자 행을 잠근 채 이미 올린 자료를 찾아 200으로 돌려주고 파일을 다시 저장하지 않는다.
- 사용자별 저장 용량 상한(`app.material.max-total-size` 200MB·`max-count` 100개, `MaterialQuotaProperties`): 올리기는 키가 없어도 사용자 행을 잠근 뒤 내 자료의 `file_size` 합계·개수를 세고, 넘으면 저장 전에 409로 거절한다. 같은 키 재전송은 상한보다 먼저 확인해 200을 돌려준다.

## 3. 마이그레이션 이력과 테스트 실행

- 지금 마이그레이션: `V1__init_schema.sql`·`V2__material_request_key.sql`·`V3__social_account.sql`(카카오 로그인)·`V4__user_ai_call_daily.sql`(사용자별 하루 AI 호출 몫)·`V5__evidence_based_learning.sql`(인지 수준·자료 근거·요약본·학습 행동)·`V6__anonymous_usage_stats.sql`(익명 AI 호출 통계·화면의 요청 실패)·`V7__email_code.sql`(이메일 인증 코드)·`V8__user_email_verified.sql`(이메일 확인 시각, 카카오·구글이 연결된 회원은 채움)·`V9__course_exam_date.sql`(과목의 다음 시험 날짜)·`V10__foreign_key_indexes.sql`(외래 키·자료 개념 조회 색인).
- 운영 DB를 처음 만들기 전 V1~V16을 V1 하나로 합쳤다(두 번째 합치기, 합치기 전 스키마와 `pg_dump --schema-only`로 같은 것을 확인). 코드 주석의 "V6 퀴즈"·"V11" 같은 표기는 합치기 전 버전 이력이다.
- 테스트는 JVM 여러 개로 나눠 돈다: H2 `test`는 자동(CPU 절반, 최대 4개), `pgTest`는 `msgTestDbShards`(내 PC `~/.gradle/gradle.properties`, 또는 `TEST_DB_SHARDS`)를 주면 JVM마다 `msg_1_test`~`msg_N_test`를 쓴다(`TestDatabaseShard`, DB는 `db/create-test-db-shards.sh`). 주지 않으면 `msg_test` 하나. CI(4 vCPU)는 나누지 않는다(4·2·1개로 재 봤지만 실행마다 편차가 더 커서 이득을 확인하지 못함).

## 4. LLM 호출과 비용 상한

- **프롬프트 캐싱:** Claude는 `AnthropicClient`가 지시문(system) 끝에 `cache_control`을 붙이고, GPT·Gemini는 제공사가 자동으로 캐시한다. 저장하는 입력 토큰 수는 세 제공사 모두 캐시 포함 입력 전체다.
- **분석 실행:** `POST runs`는 확인과 분석 행 생성까지 하고 실행을 `analysisRunExecutor`(`run-threads` 2(모델 호출 스레드 6개 ÷ 모델 3개), `run-queue` 20, 다 차면 503이고 만든 분석 행과 24시간 횟수 기록을 지워 시작하지 않은 것으로 되돌린다)에 넘겨 202로 바로 응답한다. 백그라운드 실행의 오류·동의 변경은 요청으로 돌아가지 않으니 분석 행을 `FAILED`로 남긴다. 서버가 켜질 때 그 전에 시작한 `RUNNING` 분석은 `AnalysisRunRecovery`가 `FAILED`로 바꾼다(서버 한 대 전제). 통합 테스트는 `TestLlm`이 같은 스레드에서 돌리고(`app.analysis.background=false`), 백그라운드 동작은 `AnalysisBackgroundApiTest`가 본다.
- **분석 시간 예산:** `app.analysis.deadline` 180초(실행을 시작할 때부터). 백그라운드라 Vercel 첫 응답 한도(120초)와 상관없고, `running-timeout`(10분)보다 짧게 둔다. 모델 한 번은 `app.llm.timeout`(60초)에서 끊기므로 한 번에 60초 넘게 걸리는 답은 받지 못하고, 예산은 다시 부르기까지(약 122초) 끝까지 기다리게 하는 몫이다. 늦은 모델은 시간 초과(실패)로 두고 나머지 결과를 저장한다.
- **사용자별 24시간 횟수**(`user_ai_usage`, `global/llm/UserAiUsage`): 분석 시작·퀴즈 만들기·AI 채점 실행 수는 실행 기록(`analysis_run` 등, 과목·제출에 CASCADE)이 아니라 `users`에만 연결한 이 기록으로 센다. 그래서 과목·대화·퀴즈를 지워도 한도가 다시 차지 않는다. 48시간 지난 행은 주기 작업이 지운다. `quiz_ai_call`도 만들기·채점 기록이 지워질 때 연결만 끊고(SET NULL) 남는다. 예외로 자료 개념 뽑기·개념 설명·자료 요약(`MaterialConceptService`·`MaterialSummaryService`)은 `quiz_ai_call` 행(모델 시도마다 한 줄)으로 24시간 횟수를 센다(실사용자 테스트 동안 비용을 보수적으로 세려고 유지).
- **하루 AI 호출 상한**(서비스 전체 `ai_daily_usage`, 사용자별 몫 `user_ai_call_daily`, `app.ai-daily-limit`): 서비스 전체(`calls`)와 사용자 한 명의 몫(`user-calls`, 모든 기능의 호출 합계, 계정 몇 개로 전체 상한을 다 쓰지 못하게)을 하루(한국 시간 날짜) 단위로 센다. `ModelInvoker`가 부를 때마다(다시 부를 때도) 사용자 몫 → 서비스 전체 순서로 한 번씩 받아 가고, 서비스 전체에 막히면 받아 간 사용자 몫은 돌려주며, 다 찼으면 부르지 않고 `USER_DAILY_LIMIT`·`DAILY_LIMIT`을 돌려준다. 분석·퀴즈 만들기·자료 개념 뽑기·개념 설명은 시작 전에 `ensureRemaining(userId, 부를 모델 수)`로 확인해 429를 준다(AI 채점은 `BUDGET_EXCEEDED` 대기로 남는다). `user_ai_call_daily`는 모델 스레드가 새 트랜잭션으로 쓰므로 `users`에 외래 키를 걸지 않고, 탈퇴 때 직접 지우며 지난 날짜는 주기 작업이 지운다. 서비스 전체 표는 사용자·과목과 연결하지 않아 과목 삭제·탈퇴·재가입으로 줄지 않는다.
- **익명 사용 통계**(`domain/usagestats`, `app.usage-stats`): 실제로 제공사에 보낸 호출(시도 1번 이상)마다 `ModelInvoker`가 `AiCallStats`로 `ai_call_stat`에 기능 이름(분석은 스레드 묶음 이름 `ANALYSIS`, 퀴즈 쪽은 `QuizAiCall` 목적)·제공사·모델·성공/실패와 오류 종류·시도 수·걸린 시간·토큰을 남긴다. 마감 뒤에 끝난 호출도 실제 걸린 시간으로 남고, 모델 답의 형식 검증 결과는 넣지 않는다. 화면은 시간 초과·네트워크 끊김·5xx를 `POST /api/client-failures`로 알리고 `client_request_failure`에 남는다(경로의 숫자 id는 `{id}`, 24시간 500줄 상한). 둘 다 사용자와 연결하지 않아 탈퇴해도 남고 90일 뒤 주기 작업이 지운다. 시간 예산·백그라운드 전환을 정할 때 이 두 표를 본다.

## 5. 퀴즈

- 학습 모드(시험 대비·자기개발·업무 활용)마다 지시문이 다르다(`QuizPrompt`). 만들기는 설정된 첫 모델 하나만 부르고(`app.quiz.generation-providers`), `QuizGenerationParser`를 통과한 퀴즈만 저장한다.
- 비용 상한은 24시간 만들기 요청 수·AI 채점 실행 수(처음·다시 채점, `quiz_grading_run`)·실제 모델 요청 수(`quiz_ai_call` attempts 합) 세 겹이다.
- 만들기·채점은 전체 시간 예산(`generation-deadline`·`grading-deadline`) 안에서만 기다리고, 저장할 때 기록이 아직 진행 중·마감 전인지 확인해 늦은 결과는 버린다. 채점 실행이 저장할 때 이미 끝나 있으면(다시 채점이 마감 지난 실행을 정리한 뒤) 답을 건드리지 않는다. 모델 호출은 `ModelInvoker`의 QUIZ 스레드 묶음(분석과 분리).
- 주관식 의미 판단·서술형 채점은 설정된 모델 모두가 따로 판단하고 과반 의견만 쓰며(서술형 피드백도 과반 수준을 가장 많이 낸 모델의 것) 점수는 코드가 더한다(`AnswerGradingService`).
- 외부로는 과목 이름·개념·시험 범위·직무 분야·학습자 답(사후평가는 사전평가 문제 글도)만 보낸다.

## 6. 사전·사후평가·자료 핵심 개념

- 평가는 퀴즈 행(`assessment_kind`, `pre_assessment_id`)이고 사후평가는 최신 사전평가의 개념·개념 출처·유형별 수·난이도·모드를 그대로 쓴다(`QuizGenerationService`).
- 비교(`AssessmentService.compare`)는 최신 사전평가와 그 사후평가의 최근 제출에서 채점이 끝난 답만 세고, 변화량·개념 상태·비교 가능 조건을 코드로 계산한다.
- 본문 읽기는 `MaterialTextExtractor`(TXT·MD·PPTX·PDFBox, 외부 서비스 없음, 스캔 PDF는 NO_TEXT). 핵심 개념은 `MaterialConceptService`가 AI 후보 중 이름·근거 문장이 본문에 실제로 있는 것만 `material_concept`에 저장한다(지어낸 개념은 버림). 자료 본문을 AI로 보내기 전 확인(전송 설정·동의·확인 체크·모델·한도·본문 읽기·개인정보)은 개념 뽑기·설명·요약 모두 `MaterialAiGate` 하나로 한다(요약은 재사용 판단 뒤에 부른다). 본문 읽기·개인정보 검사·원본 해시는 사용자 행 잠금 밖에서 하고(큰 PDF를 읽는 동안 같은 사용자의 다른 요청을 막지 않게), 요약은 다시 잠가 진행 중·재사용을 다시 판단한다. 퀴즈 만들기도 본문을 잠금 밖에서 미리 읽는다(`QuizSpecResolver.contentPlan`). 자세한 계약은 `docs/frontend-requests.md` 5-9절.
- 자료 본문을 외부 AI로 보내기 전에 `MaterialAiGate.maskPersonalInfo`(`PersonalInfoDetector.findExceptExampleIp`)로 개인정보 패턴을 `[가린 개인정보]`로 바꾼다(막지 않는다). 위치는 글 속 위치 표시(`SourceText.locationBefore`)로 찾고, 요약은 가린 위치·종류를 저장 JSON(`Stored.masked`)과 응답 `maskedPersonalInfo`에 남긴다. 퀴즈 답·시험 범위는 그대로 막는다(사용자가 직접 고칠 수 있는 글).

## 7. 근거 기반 학습

자세한 설계는 `docs/evidence-based-learning.md`.

- 퀴즈는 문제마다 인지 수준(개정 블룸, `BloomPlan`, 난이도와 별개)·출제 목표를 받고, 자료 본문을 쓰면 `SourceText`가 개념이 나오는 쪽·슬라이드·문단만 골라 보내고 문제별 인용을 **보낸 글 안에서** 문자열로 대조한다(위치는 서버가 찾음, 근거 확인 문제가 절반 미만이면 저장 안 함).
- 요약본(`MaterialSummaryService`, `material_summary`)은 항목마다 원문 근거·AI 보충을 나누고 같은 지시문 버전이면 다시 쓴다(자료 파일을 바꾸는 API가 없어 조회·재사용 때 파일 해시는 비교하지 않는다).
- 대화 분석 v2는 근거마다 학습 행동을 받고 상태와 맞지 않으면 근거 부족으로 낮춘다. 개념 검증 상태(`ConceptVerification`)의 "검증 완료"는 실제 확인 퀴즈가 같은 방향일 때만 준다.

## 8. 숙련도 기록

계산은 `analysis/application/MasteryCalculator`, 설정 `app.mastery.*`, 분석 응답 `concepts[].mastery`, 기록 `MasteryHistoryService`·`concept_mastery`. 산식은 `docs/frontend-requests.md` 5-10절.

- 분석이 끝날 때와 최근 분석을 돌려줄 때(`runs/latest`) 개념의 마지막 기록과 단계·근거가 다르면 한 줄을 남기고 `mastery.history`(최근 30개)를 붙인다. 지난 분석(`runs/{id}`)은 기록하지 않고 붙이기만 한다.
- 판단한 모델이 없는 분석(`failed`)은 기록하지 않고 `runs/latest`의 결과도 되지 않으며(그 시도는 `lastAttempt`로 알림), 일부 모델이 실패한 분석(`partial`)은 퀴즈·산식이 바뀌었거나 첫 기록일 때만 남긴다.
- 기록은 `analysis_run`에 CASCADE로 달려 대화 삭제·동의 철회 때 함께 지워진다.
- 퀴즈 근거는 `ConceptQuizStatsResponse.ratedCount`·`rateSum`(문제별 득점률 합)으로 센다. `score ÷ maxScore`를 숙련도에 쓰면 만점이 큰 서술형이 결과를 좌우한다(`MasteryCalculator.calculate(ConceptQuizStatsResponse, …)`).
- 결과·기록·응답의 산식 버전은 `MasteryProperties.effectiveFormulaVersion()`(형식과 올리는 규칙은 5-10절)만 쓴다. 앞 번호에 `-`가 있거나 버전이 20자(`formula_version VARCHAR(20)`)를 넘으면 서버가 시작하지 않는다.
