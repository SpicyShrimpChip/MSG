# 프론트엔드 기능 안내

`frontend/CLAUDE.md`에서 옮긴 자세한 흐름이다. 지켜야 할 규칙은 `frontend/CLAUDE.md`에 있고, 이 문서는 화면·기능이 어떻게 동작하는지를 적는다. 코드와 다르면 코드를 기준으로 이 문서를 고친다.

## 1. 공통 부품

화면을 만들 때 공통 부품을 먼저 쓴다: 버튼 `Button`, 흰 카드 `Card`, 작은 알약 `Chip`(눌러서 켜고 끄는 알약은 `ToggleChip`), 점수·비중 막대 `ScoreBar`(개념 막대는 `level`을 넘기면 보완 필요가 붉게), 금방 끝나는 저장을 기다리는 동안 도는 아이콘 `Spinner`, AI 응답을 오래 기다리는 안내 상자 `AiWaiting`(점 구슬 + 글, `thinking-orbs`를 처음 뜰 때 받는다. 세 모델 분석은 `weaving`, 그 밖의 AI 작업은 `connecting`, 아이콘 자리에 구슬만 넣을 때는 `AiOrb`. 화면에는 `AiWaitingStatus`로 둔다: 늘 있는 live 영역이라 대기 시작과 완료를 읽는다. 바깥 상자가 이미 live면 `AiWaiting`만), 파일 끌어다 놓기 `FileDropZone`, 회색 안내 상자(아이콘+글) `Notice`, 입력칸 `TextInput`·`SelectInput`(그 밖의 칸 모양은 `FIELD_CLASS`), 글 사이 글자 링크 `TEXT_LINK_CLASS`, 카드 여러 장 대신 한 장의 표처럼 보이는 목록 `LIST_PANEL_CLASS`·`LIST_ROW_CLASS`(퀴즈·자료 목록), 폼 줄과 오류 문구 `FormRow`(`error`), 확인 체크 `Checkbox`(작은 글씨 확인은 `size="caption"`), 동작 실패·막힌 이유 문구 `ErrorText`(`error` 또는 `message`), AI 글 `AiNote`·`AiBadge`(화면의 "AI 표시가 있는 내용은…" 안내 한 줄은 `AiLegend`), 강점·보완 `LevelBadge`.

## 2. 로딩·오류 화면

불러오는 동안은 `LoadingFallback`(회색 틀 `Skeleton`)이 보인다. 다 그린 화면이 이 틀보다 훨씬 길어 아래 구역·바닥글이 밀리는 곳은 `AsyncBoundary`의 `fallback`으로 그 화면 모양의 틀을 넘긴다(학습 대시보드 `DashboardSkeleton`은 결과 자리를 화면 높이만큼 잡는다). `AsyncBoundary`는 `QueryErrorResetBoundary`로 감싸 "다시 시도"가 실패한 조회를 다시 부르게 한다. 상세 화면처럼 없거나 남의 것(서버 404)일 수 있는 화면은 `notFoundAction`(예: `{ label: '퀴즈 목록으로', to: '/quizzes' }`)을 넘겨, 404면 "다시 시도" 대신 목록으로 가는 버튼을 보여 준다. 화면을 그리다 난 오류와 배포 뒤 옛 화면 코드 불러오기 실패는 라우터 루트의 `RouteErrorPage`가 받는다(코드 불러오기 실패는 30초 안에 한 번만 자동 새로고침).

## 3. 움직임

- `main.tsx`에서 `LazyMotion`(필요한 기능만, `strict`)과 `MotionConfig reducedMotion="user"`로 감쌌다. 그래서 `motion.div` 대신 `motion/react-m`의 `m.div`를 쓴다(`motion.*`은 번들을 키우고 `strict`라 오류가 난다).
- 단순한 색·그림자 전환은 `index.css`가 링크·버튼·입력칸에 기본으로 걸어 둔다.
- 페이지 전환은 `PageTransition`(본문 페이드인), 코드 불러오는 동안은 `NavigationProgress`(화면 위 진행 막대).
- 스크롤에 따라 장면이 바뀌는 구간(메인 스크롤 소개): 긴 구간 안에 `sticky` 무대를 두고 `useScroll`의 진행도로 단계를 넘긴다. 장면 전환 곡선은 `SWEEP_TRANSITION`. 장면은 가짜 브라우저 틀(창 점·주소줄) 없이 흰 카드에 화면 이름표만 달고(`SceneCard`), 왼쪽에는 작은 단계 표시·짧은 제목·한두 줄 설명과 지금 단계만 잉크 선으로 짚는 단계 이름 목록을 둔다. 장면 안 요소는 `SceneMotion`의 `Reveal`·`MaskSwap`·`SlotItem`으로 차례로 움직이고, 좁은 화면·"동작 줄이기"에서는 `SceneMotionContext`를 꺼서 고정 없이 세로로 쌓고 마지막 모습만 보여 준다.
- 화면 모드를 바꿀 때는 **View Transitions**로 이전 화면과 새 화면을 겹쳐 서서히 바꾼다(`useThemeStore`의 `applyTheme`, 시간 350ms·곡선 `cubic-bezier(0.4, 0, 0.2, 1)`, `--theme-transition-*`). 색을 하나씩 섞는 방식(CSS 전환)은 쓰지 않는다: 글자색과 배경색이 서로 반대로 뒤집히는 전환을 색별로 섞으면 중간에 두 밝기가 같아져(대비 1.5~2.5까지 떨어짐) 글자가 잠깐 사라졌다 나타나 컷편집처럼 보였다. 전환하는 동안 `theme-vt` 클래스가 색 토큰·요소 전환을 모두 끈다.
- View Transitions를 지원하지 않는 브라우저의 폴백: 색 토큰(`--color-*`)을 `src/styles/theme-transition.css`에서 `@property`(`<color>` 타입)로 등록하고 `:root`에서 `transition`을 걸어 토큰을 쓰는 모든 요소가 함께 서서히 따라오게 한다. 그동안 `theme-switching` 클래스(400ms)가 요소별 전환을 꺼서 한 박자씩 늦게 따라오지 않게 한다. "동작 줄이기"를 켠 기기는 두 방식 모두 쓰지 않고 바로 바뀐다. 이 파일의 색 부분은 `index.css`의 `@theme` 값에서 만든 것이다(초기값은 라이트 값).
- Motion으로 움직이는 요소(`ThemeToggle`의 해·달 아이콘)는 CSS 전환이 아니라서 `theme-switching`의 영향을 받지 않는다.
- "동작 줄이기"를 켠 기기에서는 CSS 움직임이 사실상 꺼지고(`index.css`), Motion은 이동·회전(transform) 움직임을 건너뛴다.

## 4. 로그인·인증 구조

- **로그인 상태**는 `store/useAuthStore.ts`(Zustand)가 든다. `status`는 `unknown`(새로고침 뒤 세션 복원 중) / `authenticated` / `anonymous`이다. localStorage에는 "로그인한 적 있음" 표시(`msg-has-session`)만 남겨, 새로고침 뒤 갱신 요청을 보낼지 정한다.
- **새로고침 복원:** `main.tsx`가 `restoreSession()`(`api/auth.api.ts`)을 불러 HttpOnly 쿠키의 Refresh Token으로 Access Token을 다시 받는다.
- **토큰 갱신(`api/axios.ts`):** 요청 인터셉터가 `Authorization: Bearer`를 붙인다. 401이 오면 `refreshAccessToken()`으로 한 번 갱신하고 원래 요청을 다시 보낸다. 여러 요청이 동시에 401을 받아도 갱신은 한 번만 보낸다. 탭끼리는 Web Locks(`navigator.locks`, 이름 `msg-auth-refresh`)로 차례를 지키고, Web Locks가 없으면 그냥 보낸다(서버가 10초 유예로 받아 준다). `/auth/*` 요청은 갱신하지 않고, 갱신이 실패하면 `clearSession()`으로 로그아웃 상태가 된다.
- **화면 가드:** `router/RequireAuth.tsx`는 로그인이 필요한 화면을 감싼다(`unknown`이면 로딩, `anonymous`면 `/login`으로 보내고 `state.from`으로 원래 화면에 돌아온다). `router/RequireAdmin.tsx`는 `useMe()`의 `role`이 `ADMIN`이 아니면 안내 화면을 보여 준다.
- **내 정보**는 `hooks/useMe.ts`(React Query `['me']`)로 읽고, 로그인했을 때만 불러온다.

### 체험 모드

- `store/useDemoStore.ts`가 세 가지를 구분한다: `NO_BACKEND`(백엔드 없음: 로그인 가드·세션 복원·로그인 닫힘 안내·Turnstile), `DEMO_AVAILABLE`(체험 버튼을 켤 수 있음, 실제 서버 빌드에서도 true), `isMockData()`·`useMockData()`(지금 데이터를 `mocks/`에서 읽는지 = 백엔드가 없거나 체험 중). API 함수의 `isMockData()`는 React 밖이라 부르는 순간의 값이다.
- 목업 모드(`VITE_USE_MOCK=true`, Vercel 배포)에는 로그인이 없어서 "체험 모드"로 가드를 통과한다. `store/useDemoStore.ts`의 `active`(탭 `sessionStorage`)가 켜져 있어야 `RequireAuth`가 화면을 열고, 아니면 `/login`으로 보낸다.
- 켜는 곳은 `DemoStartButton`("로그인 없이 체험해 보기": 메인 첫 화면·시작 안내·로그인/가입 화면의 안내 상자 `MockAuthNotice`)이고, 체험 중에는 `DemoBanner`(`Layout` 맨 위 띠, 상단바와 한 묶음으로 화면 위에 고정)가 "예시 데이터"라고 알리며 "체험 끝내기"로 끈다.
- 체험을 시작·끝낼 때 목업 기록(`msg-mock-*`, 공지 제외)을 지우고, 체험 중에는 계정 메뉴를 숨기며 마이페이지는 "체험에서는 보여 드리지 않아요" 안내를 보여 준다. 끝낼 때는 가드가 먼저 `/login`으로 보내 버리지 않게 `window.location.assign('/')`로 메인을 새로 불러온다.
- 체험 중 만든 퀴즈(`msg-mock-created-quizzes`)도 새로고침해도 남고, 새 퀴즈 id는 가장 큰 id 다음이라 앞 퀴즈 결과를 이어받지 않는다.
- 체험 퀴즈는 AI를 부르지 않는다. 만들기·사전사후평가는 예시 문제 은행(`mocks/quizBank.ts`, 색채학 기초·한국사 각 5개 개념, 개념마다 객관식 2·주관식 1·서술형 1)에서 고른 과목·개념(확인 퀴즈는 그 개념, 평가는 자료 개념)의 문제를 유형을 번갈아 요청한 개수만큼 고르고, 모자라면 있는 만큼만 낸다. 제목에 "(체험 예시)"를 붙인다. 채점은 객관식 정답 비교, 주관식 인정하는 답 일치, 서술형은 기준마다 미리 정한 핵심 낱말 묶음(모두 있으면 충족, 일부면 절반)으로 코드에서만 하고 채점 대기는 없다. 체험 모드 안내 문구는 "목업"·"서버 코드" 같은 개발 용어 없이 "체험 모드에서는 …"으로 쓴다. 확인 퀴즈 결과는 그 개념의 확인 이력(`msg-mock-study-checks`)에 더해 학습 상태·커리큘럼에 반영되고, 만들고 안 푼 확인 퀴즈는 `msg-mock-study-open-checks`가 기억한다.
- 예시 분석은 색채학 기초(과목 1)만 있고, 다른 과목은 "예시 결과가 없어요"로 보여 준다(다른 과목에 색채학 개념을 보여 주지 않는다). 사전사후평가 비교는 체험 중 만든 평가가 있으면 그 결과로, 없으면 색채학 기초 예시로 보여 주고 다른 과목은 "아직 사전평가가 없어요"다. 예시 사전평가가 있는 자료(1·2)는 체험에서 사후평가를 이어 만들 수 있고, 풀면 예시 사전평가와 비교한다. 관리자 화면(`RequireAdmin`)은 체험에서도 열지 않는다.
- **실제 서버 모드(`VITE_USE_MOCK=false`)에서도 체험을 켤 수 있다(주소 하나로 체험·실제 서비스):** 로그인하지 않았을 때만 체험 버튼이 보이고(로그인·가입 화면 안내 상자에도), 시작할 때 React Query 캐시를 비운다. 체험 중에는 가드가 로그인 없이 화면을 열고, API 함수는 `isMockData()`로 서버를 부르지 않으며(`store/useDemoStore.test.ts`가 지킨다), 새로고침해도 세션을 되살리지 않는다. 체험 중에 로그인하면 `login()`이 체험을 끝내고 그때부터 내 데이터를 읽는다.

## 5. 주요 화면 (GNB 4개 + 드롭다운)

메뉴 순서는 학습 흐름을 따른다: 학습자료(모으기: 과목·자료·AI 대화 가져오기) → 학습분석(진단: 대시보드) → 맞춤학습(공부·확인: 커리큘럼·사전·사후평가·퀴즈) → 서비스 소개. 하위 화면이 하나인 학습분석·서비스 소개는 펼치지 않고 바로 간다(`MENU`의 `children`이 빈 배열). 맞춤학습은 한 흐름이 있는 커리큘럼을 "여기서 시작"으로 맨 위에 두고 항목마다 설명 한 줄을 단다. 주소와 메뉴 묶음이 다를 수 있어서(`/analysis/import`는 학습자료) 현재 위치는 `components/layout/menuActive.ts`의 `currentMenuPath`가 가장 구체적인 경로 하나로 고른다.

- 학습자료: 내 학습자료(목록), 자료 업로드, 자료 상세(탭: 요약 / 핵심 개념 / 퀴즈)
- 맞춤학습: 맞춤 커리큘럼(`/curriculum?courseId=`, `GET /api/curriculum/courses/{id}`의 `flow`: 1 사전평가 → 2 개념 공부("개념 보기" → 자료 상세 `?tab=concepts&concept=`, 개념 카드의 "학습 완료"는 `POST /api/materials/{id}/concepts/progress`, 진행률은 `flow.progress`. 자료 개념이 없고 키워드 개념뿐이면 카드에 "퀴즈로 확인하기"(→ `/quizzes/new?courseId=&concept=`)가 뜨고, 진도는 사전평가를 낸 뒤 채점된 키워드 퀴즈 수로 센다) → 3 확인 퀴즈(`/quizzes/new?checkMaterialId=&checkConceptId=`, 결과로 이해 확인·복습 필요·추가 확인 필요) → 4 사후평가. 점수 막대 옆 숫자·개념 수는 단계 요약 문장(서버)에만 두고, 채점 규칙 문단은 "점수는 어떻게 세나요?" 접힘에 둔다. 학습 완료는 공부했다는 기록일 뿐 이해 여부·숙련도를 바꾸지 않는다. 단계 상태·요약은 서버 규칙이라 먹색, 기존 개념별 순서·"이 순서인 이유"는 접힌 "복습 우선순위와 근거"에, AI 다음 개념 제안만 보라), 퀴즈(목록·만들기 `/quizzes/new`·풀기·결과, 모의시험 선택). 만들기 요청 키는 탭 sessionStorage에 두고 새로 고치면 `GET /api/quizzes/generations/{key}`로 결과를 찾는다. 퀴즈 AI 기능은 `me.aiQuizConsent`(AI 퀴즈 처리 동의, 대화 분석 동의와 별도)가 있어야 쓸 수 있다. 학습 모드 3가지(시험 대비·자기개발·업무 활용)와 객관식·주관식·서술형. 풀던 답은 탭의 sessionStorage(`quizDraft.ts`)에만 두고, 점수·채점 상태·결과 판단은 서버 값 그대로(먹색), 해설·피드백·모범 답안·다음 개념 제안만 AI(보라)로 보여 준다
- 사전·사후평가(`/assessments`): 과목에 연결된 자료를 골라 사전평가 → 공부 → 사후평가(같은 개념·유형·문항 수·난이도). 평가할 개념은 자료에서 뽑은 개념(`MaterialConceptPanel`, 자료 상세 "핵심 개념" 탭과 공용: 근거 문장은 자료 원문이라 회색 인용, AI 설명만 보라), 없으면 과목 키워드. 자료 본문 전송은 서버 설정(`ai-status.materialContentEnabled`, 기본 꺼짐)이 꺼져 있으면 체크를 숨기고 이유를 보여 준다. 켜져 있어도 요청마다 확인 체크가 있어야 한다. 대시보드 아래쪽 `AssessmentComparisonPanel`(맨 위 요약 칸의 "자세히"가 내려오는 곳)이 사전(주황 `chart-pre`)·사후(먹색 `chart-post`) 막대, %p 변화, 오른 개념·아직 부족한 개념(복습 퀴즈 링크), 비교 주의 문장을 서버 값 그대로 보여 준다(채점 대기는 틀린 답으로 세지 않음). 채점 판단이 AI 1개뿐이면 "AI 1개만 판단 (다수결 아님)"
- 학습분석: 학습 대시보드(학습 분석 API, 배치 JSON 틀). AI 대화 가져오기는 주소는 `/analysis/import`지만 메뉴는 학습자료
- 공지사항(목록·상세): 커뮤니티 메뉴는 멘토링에서 뺐다(AI 기능이 없어 서비스가 산만해 보이고, 익명성을 지키는 서비스 정체성과 맞지 않는다). 화면·API는 남아 있고, 관리자 공지 관리와 검색 결과에서만 연다
- 관리자(`/admin/notices`·`new`·`:id/edit`, 관리자만): 공지 작성·수정·삭제. 상단바 "관리자" 링크는 `me.role === 'ADMIN'`일 때만 보인다. 목업 모드에서는 체험 모드에서도 열지 않고(개발 중 `VITE_MOCK_OPEN_ACCESS=true`만 예외), 그때 공지는 브라우저(`msg-mock-notices`)에만 저장된다
- 서비스 소개(상단). 이용약관·개인정보 처리방침은 푸터에만 둔다(작성지침에 따라 링크 이름은 띄어 쓴 "개인정보 처리방침", 푸터에서 굵게)
- 메인(`/`): 지금은 비로그인 소개 하나 — 구역 11개를 위아래로 쌓는다(`pages/main/components/landing/`, 구역마다 독립 컴포넌트): 첫 화면(흩어진 종이 그림 + 체험·대화 가져오기 버튼) → 사실 세 줄 → 오늘 할 것 → 막힌 곳 짚기 → 세 AI가 따로 판단 → 단계와 근거 → 두 가지 시작과 한 길 → 개인정보 흐름 → 찾은 자리에서 공부 → 다시 확인 → 마지막(가지런한 종이 더미). 예시 카드는 실제 화면이 아니라서 "예시 화면이에요 · 화면 이름"을 붙이고, 눌러서 움직이는 건 체험하기·AI 대화 가져오기·자료 올리기 링크뿐이다. 랜딩 색은 `pages/main/landing.css`의 `.landing` 안에서만 정의하고(앱 `@theme` 색과 따로, 밝은/어두운 화면은 `:root.dark`를 따른다), 그림은 `src/assets/landing/`에서 화면 모드에 맞는 한 장만 CSS 배경으로 불러온다. 이 CSS는 index.css보다 먼저 읽히므로 맨 위의 `@layer theme, base, components, utilities;` 선언을 지우지 않는다(지우면 Tailwind 리셋에 져서 스타일이 빠진다). 로그인 홈(가입 직후·기록 쌓는 중·기록 있음)은 아직 없음(흐름은 정해 둠)
- 그 외: 로그인("비밀번호를 잊으셨나요?" 링크 → `/password-reset`: 이메일로 6자리 코드를 받고 코드·새 비밀번호를 한 화면에서 입력, 바꾸면 모든 기기에서 로그아웃되므로 로그인 화면으로 보내 이메일을 이어 받는다), 회원가입(비밀번호 4조건 실시간 표시, `VITE_TURNSTILE_SITE_KEY`가 있고 실제 모드면 Cloudflare Turnstile 자동 가입 방지 `TurnstileWidget`: 확인 전엔 가입 버튼을 막고, 가입이 실패하면 토큰을 새로 받는다. 처리방침 7·8·14번에 적었다), 마이페이지(동의 철회·데이터 삭제, 대화 가져올 때 가릴 단어), 검색
- 가입 뒤 이동: 가입이 성공하면 같은 이메일·비밀번호로 바로 로그인하고(`signupThenLogin`), 로그인 가드나 시작 안내가 넘긴 `state.from`(가려던 화면)으로 보낸다. 로그인만 실패하면(시도 제한 등) 로그인 화면이 이메일과 `from`을 이어 받는다. 주소에 넣지 않아 외부 링크로 엉뚱한 곳에 보낼 수 없고, 새로고침하면 사라져 메인으로 간다
- 회원가입 동의(`SignupAgreements`, 「개인정보 처리 통합 안내서」 2025.7. Ⅳ 기준): 서비스에 꼭 필요한 정보는 필수 동의가 아니라 "개인정보 수집·이용 안내"(항목·목적·근거·보유 기간)를 보여 주고 **확인** 체크 하나(이용약관 포함)로 받는다. AI 대화 분석만 **선택 동의**로 따로 두고 목적·항목·보유 기간·거부해도 되는 점을 함께 알리며, 처음엔 체크하지 않은 상태로 둔다

## 6. AI 대화 가져오기 (브라우저 처리)

화면은 `pages/analysis/ConversationImportPage.tsx`(4단계: 파일 고르기 → 공부한 대화 고르기 → 가린 내용 확인 → 보내기), 단계별 부품은 `pages/analysis/components/import/`.

- **Web Worker:** 파일 읽기(zip 풀기·파싱, `utils/conversation/readExportFiles.ts`)와 가리기(가린 곳 목록 포함, `maskConversationWithSpots`)는 대화 처리 Worker(`utils/conversation/worker/`)에서 한다. 화면은 `readExportFilesOffThread`·`maskConversationsOffThread`(가리기 단계는 `useMaskedConversations`)만 부르고, Worker를 만들 수 없거나 깨지면 같은 함수를 화면 스레드에서 부른다.
- **러스트 WebAssembly(`wasm/conversation-core`):** zip 항목 압축 풀기·CRC 확인과 개인정보 가리기는 러스트 크레이트를 WASM으로 빌드해 Worker에서 부른다(`utils/conversation/core.ts`, 쓰기 전에 `loadConversationCore()`). JSON 파싱은 브라우저 `JSON.parse`(이미 네이티브)를 그대로 쓴다. 위치는 UTF-16 단위로 돌려준다. 테스트는 `src/test/setupWasm.ts`가 WASM을 먼저 초기화한다. zip 열기에 쓰던 fflate는 이제 테스트에서 zip을 만들 때만 쓴다(개발 의존성). 측정(글 344만 자·zip 52MB, Node): 압축 풀기+CRC는 예전 JS(fflate)보다 2.3배 빠르고, 가리기는 V8 정규식과 비슷하거나 조금 느리다
- **파일 읽기:** 내보낸 zip을 압축 풀지 않고 받는다. `utils/conversation/archive.ts`가 zip을 `Blob.slice`로 필요한 부분만 읽는다(3GB zip도 통째로 메모리에 올리지 않는다). `zipReader.ts`가 끝의 중앙 목차(ZIP64 포함)를 읽어 대화 기록 파일(`conversations*.json`, Gemini 활동 기록 HTML)만 꺼내 풀고(deflate 해제·CRC 확인은 러스트 WASM, 푼 크기 합계 상한 300MB), 목차가 없는 잘린 zip은 앞에서부터 로컬 헤더를 따라가며 건지고 "파일이 잘려 있어요" 안내를 낸다. 잘린 ChatGPT zip(3.5GB, 대화 527개)을 이 방식으로 읽는 것까지 확인했다. 크기를 데이터 뒤에 적는 zip(data descriptor)은 아직 못 읽는다. 대화 없이 알려진 파일(`user.json`, `conversation_asset_file_names.json` 등)은 이름으로 알아보고 조용히 건너뛴다(회색 안내 `MergedImport.notices`). 압축을 푼 `conversations.json`도 받는다. 여러 파일을 고르면 `merge.ts`가 같은 대화를 하나로 합친다
- **서비스별 구조:** `utils/conversation/sources/`(`chatgpt.ts`, `claude.ts`, `gemini.ts`)에 서비스마다 파일을 알아보고 읽는 방법을 두고, 새 서비스는 `index.ts`에 추가한다. 세 서비스 모두 실제 내보내기 파일로 확인했다. zip 안 구조, 읽는 필드, 서비스별 함정(Gemini 제목 없음·분기·지운 대화, Claude 가지 등)은 [conversation-export-formats.md](conversation-export-formats.md)에 있고, 형식이 바뀌면 실제 파일로 확인한 뒤 그 문서도 고친다
- **Claude 목록 파일:** Claude 내보내기는 먼저 "다운로드 목록 파일"(`manifest-....json`, 대화 없음)을 준다. `manifest.ts`가 알아보고 안의 zip 링크만 보여 준다. 그 링크를 우리 서버가 대신 열지 않는다(claude.ai 로그인이 필요하고 원본이 서버로 오면 안 된다)
- **고르기:** `assign.ts`가 내 과목 키워드로 공부한 대화를 과목별로 나누고, `search.ts`가 본문 검색·정렬을 한다(모두 브라우저 안). 키워드는 대소문자를 무시하고, **영문 키워드(ASCII 영문·숫자와 공백·`./+#&-`로만 된 것)는 낱말 경계에서만** 찾는다(앞뒤가 ASCII 영문·숫자가 아니어야 함: "ship"의 "IP"는 안 걸리고 "IP를"은 걸림). 한글이 든 키워드는 부분 문자열이다(`filter.ts`). 검색어는 부분 문자열 그대로다
- **과목 등록:** 키워드 있는 과목이 없으면 파일 고르기 전에 과목 폼(`CourseGate` → `CourseQuickForm`, 내 과목 화면의 `CourseForm` 재사용)을 먼저 보여 주고, 2단계의 "과목·키워드 더하기"도 그 자리에서 연다. 키워드를 더하면 읽은 대화를 다시 나누고, 새로 걸린 대화는 선택된 상태로 들어간다
- **가리기:** 규칙(이메일·전화번호·주민·외국인등록번호·카드번호·계좌번호·키·IP, 내 이름 `[이름]`, 사용자가 넣은 단어 `[가린 단어]`)은 러스트 WASM(`wasm/conversation-core/src/mask.rs`)에 있고, `mask.ts`는 그것을 불러 가린 곳 목록을 만든다. 계좌번호는 하이픈 3~4덩어리·숫자 합계 10~14자리(은행마다 위치가 달라 모양으로 묶음, 근거는 금융결제원 「참가기관별 CMS 계좌번호 체계」)면 늘 가리고, 그 밖(숫자만 붙여 쓴 것, 증권사·일부 은행의 7~9자리, 2덩어리)은 앞 15글자 안에 "계좌·입금·은행·증권사 이름" 같은 말이 있을 때만 가린다. 뒤의 것은 앞 글에 따라 정해 서버 `PersonalInfoDetector`가 검사하지 않는다. 규칙을 러스트로 옮길 때 JS 정규식과 결과를 맞추려면 `\d`·`\b`는 ASCII로 직접 쓰고 `regex`에 없는 앞뒤 확인은 코드로 한다(`fancy_regex`는 40배 넘게 느림, `docs/wiki/frontend.md`). 3단계에서 가린 곳 목록과 원래 글자(이 화면에서만)를 보여 준다
- **가릴 단어 저장:** 마이페이지와 3단계 "이 브라우저에 기억하기"로 저장한 단어는 localStorage에 계정별 키(`msg-mask-words:<id>`)로만 둔다. 읽기·쓰기는 `utils/maskWords.ts` 한 곳이라 기기 간 동기화로 바꿀 때 이 파일만 고친다. 화면은 `useSavedMaskWords` 훅으로 쓴다. 동의 철회·탈퇴가 성공하면 지운다
- **대화 보기:** `ConversationView.tsx`가 2·3단계에서 대화를 채팅창 모양으로 보여 준다. AI 답변 마크다운은 `react-markdown`으로 React 요소를 만들고, 요소 모양은 `markdownComponents.tsx`(링크는 새 탭, 다른 사이트 이미지는 불러오지 않음), 가린 표시(회색)·키워드 형광펜은 `marks.ts`(학습 키워드는 고른 규칙과 같이 낱말 경계로, 검색어는 부분 문자열로 칠한다). 3단계 가린 곳 목록의 "보기"는 그 줄만 원래 글자를 보여 주고(위 "원래 글자 보기"는 전체), 본문의 그 가린 표시 하나를 CSS Custom Highlight(`::highlight(mask-focus)`)로 진하게 칠하고 스크롤한다(`focus.markIndex` = `MaskedSpot.labelIndex`, 코드 블록 안도 칠한다. 본문은 서버로 가는 모습 그대로 `[IP]`처럼 보인다)
- **보내기:** 사용자가 체크한 대화만 가린 상태로 보낸다. `send.ts`가 과목마다, 요청 크기(1MB, 임시값)와 대화 수(50개)에 맞춰 나누고, 혼자 큰 대화는 메시지를 버리지 않고 조각으로 나눈다(`docs/frontend-requests.md` "대화 가져오기")

## 7. 학습 대시보드

- `/analysis`는 과목을 골라 백엔드 학습 분석 API(`api/analysis.api.ts`: `providers`, `runs/latest`(`LatestAnalysis`: 모델이 판단한 최근 결과 `run` + 그 뒤의 진행 중·실패한 시도 `lastAttempt`, 없으면 404 → 둘 다 `null`), `runs` 시작)로 그린다. 타입은 백엔드 `AnalysisRun` 그대로(`types/analysis.ts`). 모델이 모두 실패한 분석은 이전 결과를 덮지 않고 안내(`FailedAttemptNotice`)로만 보여 주고, "분석하기"는 서버가 바로 돌려주는 시작 응답을 진행 중 시도(`withStartedAttempt`)로 캐시에 넣고, 서버가 분석 중이라고 하면(새로고침·다른 화면에서 돌아와도) `AiWaiting`을 띄우고 버튼을 막은 채 끝날 때까지 3초마다 다시 확인한다. GPT·Claude·Gemini가 따로 판단한 결과를 개념마다 비교해 보여 준다.
- **화면 구성:** 위에서 아래로 공부할 순서대로 본 개념 목록(`ConceptList`, 가장 중요해서 맨 위) → 요약 칸 4개(`SummaryStrip`: 숙련도 분포·모델 의견 개수·사전→사후평가·학습 진도, 상자 없이 얇은 세로선으로 나눔) → 모델 연결 상태·분석 요약 → 사전·사후평가 비교·학습 진도 자세히. 개념 한 줄에 순서·이름·숙련도·모델 판단 표식(`ModelVerdictMark`: 같은 크기 칸에 위에서부터 모델 이름·판단 아이콘·짧은 판단 글자(`verdictMarkLabel`, 연결 안 됨·판단 없음 포함). 알약 대신 칸을 나란히 두어 같음·갈림이 모양으로 보인다)을 두고, 누르면 그 자리에서 왼쪽은 코드 값(숙련도 근거·변화·내 피드백), 오른쪽은 AI(추천 공부 방법·모델별 판단과 근거 `ConceptJudgments`)가 펼쳐진다. 처음엔 1번 개념만 펼친다. 새 분석이 도착하면 영역마다 테두리 빛이 한 바퀴 돈다(`ResultBeam`).
- **숙련도(코드 계산, `concepts[].mastery`):** 개념 줄의 숙련도(`MasteryMeter`: 세 칸 막대 + 아이콘 + 근거 부족·보완 필요·보통·강점)와 펼친 칸의 근거(`MasteryEvidence`: 반영한 퀴즈 문제 수·문제별 평균 득점률(산식 v1 기록은 얻은 점수 비율, 판정은 `formulaMajor`), 대화 수·모델 판단, 근거 부족이면 `quizNeeded`로 "퀴즈 N문제 더"). 그 아래 "이 개념의 변화"(`MasteryTrend`: 단계×날짜 점 그림 최근 6개 + 기록 목록, 문장은 `utils/mastery.ts`)와 바로 앞 기록 대비 "한 단계 올랐어요"(근거 부족·산식 변경이 끼면 표시 안 함). 방사형 그래프·과목별 비중은 아직 없다.
- "이 판단, 내 생각과 맞나요?"(`ConceptFeedbackBox`, 펼친 칸 왼쪽 숙련도 근거 아래): 이미 알아요 / 더 공부할래요 / 선택 취소를 피드백 API(`PUT·DELETE`)로 저장하고 최근 분석을 다시 불러온다. 내 선택은 AI 판단을 바꾸지 않고 "더 공부할래요"만 추천 순서 맨 앞으로 옮긴다(순서는 서버가 매긴다). "이미 알아요"를 고르면 "확인 퀴즈 만들기"(`/quizzes/new?mode=self_development&concept=`)로 가고, 그 뒤에 푼 결과(`concepts[].quiz.confirmation`, 서버 코드 규칙)를 같은 상자에 보여 준다.

## 8. 대시보드 동적 배치

- 배치 검증(`parseDashboardLayout`)은 없는 id, 같은 영역·같은 순서 번호 중복, 80자를 넘거나 빈 이유, 형식이 다른 숫자를 거르고 기본 배치(`DEFAULT_LAYOUT`)로 보여 준다. 배치에서 빠진 영역은 기본 순서로 뒤에 붙인다.
- 지금 백엔드는 배치를 주지 않아(`AnalysisRun.layout` 없음) 실제 화면은 기본 배치이고, 목업에만 예시 배치가 있다.
- 허용 영역 id: `summary`(요약 칸 `SummaryStrip`), `concepts`(개념 목록 `ConceptList`), `models`(모델 연결 상태 + 분석 요약). 영역은 모두 한 줄 전체로 위에서 아래로 쌓는다(예전처럼 표와 상세를 좌우로 나누면 상세가 길어 표 옆이 크게 비고, 시선이 좌우로 오갔다). `size`는 스키마에 남아 있지만 화면에서는 쓰지 않는다.
- 각 영역 제목 오른쪽 "이 자리인 이유" 말풍선(AI, 보라색)으로 이유를 보여 준다. 마우스를 올리거나 키보드로 가면 뜨고, 클릭·탭하면 고정, Esc·바깥 클릭으로 닫힌다. 그리고 맨 위 한 줄 띠(`LayoutSummary`)에 전체 이유와 **배치할 때 본 숫자**(코드, 파란색)를 나란히 보여 주고, **"기본 배치로 보기"**로 사용자가 AI 배치를 끌 수 있다.
- "PDF로 받기"는 브라우저 인쇄(`window.print()`)를 연다. 상단바·푸터·버튼은 `print:hidden`으로 인쇄에서 뺀다.

## 9. 디자인 (공부 책상: 중립 회색 + 먹색)

방향은 "공부 책상"이다: 꼼꼼하고 차분하고 조금 다정하게. 바탕·테두리·글자는 랜딩과 같은 중립 회색이고, 색은 내용(초록=강점, 붉은색=보완 필요, 보라=AI, 네온 연두=형광펜)에만 쓴다. 버튼·선택 표시·핵심 숫자는 글자와 같은 먹색이다. 처음 시안은 Claude 디자인 캔버스 "AI LMS 현대화 시안"·"AI LMS 메인 홈 시안"이다.

- 굵기는 400·500·600만 쓴다(`font-semibold`가 가장 굵다). 위계는 굵기가 아니라 글자 크기와 색으로 만든다.
- 알약(둥근 바탕 칩)은 상태 하나를 짚을 때만 쓰고, 개수·메타 정보는 조용한 글자로 쓴다. 그림자는 중립 먹색(`shade`)으로 작게, 색 있는 그림자는 쓰지 않는다.

- 상단바 한 줄: 왼쪽 로고 → 주 메뉴(선택된 메뉴는 회색 알약 + 먹색 글자, 호버 드롭다운. 알약은 하나뿐이라 마우스·키보드로 옮긴 메뉴로 미끄러져 가고 벗어나면 제자리로 돌아온다(`Gnb`가 칸을 재서 움직임). 알약의 왼쪽·오른쪽 끝을 따로 움직여(가는 쪽 앞 끝은 빠른 스프링, 뒤 끝은 느린 스프링 `PILL_*_SPRING`) 늘어났다 끌려오듯 줄고, 늘어난 만큼 높이를 살짝 줄인다. 필터 없음) → 오른쪽 검색·계정(로그인 글자 + 회원가입 버튼)·화면 모드 버튼(해·달 하나). 1024px 미만은 주 메뉴 대신 햄버거 메뉴(`MobileMenu`, 흰 패널)이고, 이때도 상단바가 페이지 바탕색 띠로 위에 붙어 따라온다(메뉴가 화면보다 길면 패널 안에서 스크롤). 1024px 이상에서는 알약 없이 본문 폭(1152px)에 맞춰 페이지 위에 바로 놓인다. 맨 위에서는 바탕이 투명하고, 내려온 뒤에는 화면 폭 전체에 페이지 바탕색 띠와 아래 선을 깐다(`useScrolledFromTop`, 띠 색은 `--header-band`. 랜딩도 앱과 바탕색이 같아 따로 바꾸지 않는다).
- **아래로 내리면 상단바가 숨고, 조금이라도 위로 올리면 스프링으로 다시 나온다(`useHideOnScroll`, 학습 화면을 읽는 동안 자리를 비워 둔다).** 맨 위 근처, 키보드 포커스·마우스가 상단바 안에 있을 때, 햄버거 메뉴·휴대폰 검색칸이 열려 있을 때는 숨기지 않는다. 체험 모드 띠는 숨지 않고 상단바가 그 뒤로 빠진다. 숨은 동안 빈 자리는 클릭을 통과시킨다(`Layout`의 묶음 `pointer-events-none`). 그래서 스크롤 때 높이 줄이기·검색칸 접기는 없앴고, 검색칸은 넓은 화면에서 늘 펼쳐 둔다(휴대폰 폭만 돋보기).
- 메뉴는 로고 옆(48px)에 붙이고 검색·계정은 오른쪽 끝에 둔다(메뉴를 정가운데에 두면 넓은 오른쪽 묶음 때문에 오른쪽으로 쏠려 보였다). 상단바 바깥 자리(h-20)는 고정이라 아래 내용이 들썩이지 않는다
- 상단바에는 유리 재질을 쓰지 않는다. 굴절(SVG 필터 `GlassSurface`)은 밝은 바탕에서 보이지 않고 코드·스크롤 비용만 남아 뺐고, 떠 있는 알약(`.glass` + 흐림)은 조용한 화면 위에서 무거워 바탕색 띠로 바꿨다. `.glass`는 주 메뉴 드롭다운에만 남아 있다(흐림 없이 그림자·선만)

- 서브페이지(`SubPage`): 왼쪽 정렬 큰 제목·부제. `HOME > 경로`는 쓰지 않는다(현재 위치는 주 메뉴 선택 표시로 알려 준다). 폼·글 위주 화면은 `narrow`(`form` 896px·`reading` 1024px)를 넘겨 제목과 본문을 같은 폭으로 가운데에 둔다(넓은 창에서 왼쪽으로 쏠리지 않게). 화면 안쪽에는 `max-w-*`를 따로 두지 않는다. 표·카드 목록 화면은 넘기지 않고 전체 폭
- 폼(`FormRow`): 위에 라벨, 아래 입력칸(높이 44px)을 세로로 쌓는다. 표 형식(회색 라벨 칸)은 쓰지 않는다. 파일 고르기는 끌어다 놓는 영역 + 숨긴 입력칸

### 색 토큰

Tailwind 4 `@theme`에 아래 이름으로 등록한다(`src/index.css`, 기본 팔레트 `blue-600` 등을 덮어쓰지 않는 의미 기반 이름).

| 토큰                                           | 라이트 / 다크                                                                                      | 쓰는 곳                                                                                                          |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `heading` / `heading-soft`                     | `#1e1f20` / `#3a3b3d` (다크 `#e6e7ea` / `#cfd1d6`)                                                 | 페이지·카드 제목, 로고 글자·가루 / 섹션 제목, 표 상단선                                                          |
| `logo`                                         | `#c2e000` (다크 `#d8f53a`)                                                                         | 로고의 별표에만(네온 연두, 형광펜 색). 로고 파일·구성은 `docs/brand/README.md`                                   |
| `primary` / `on-primary` / `primary-hover`     | `#303236` / `#f6f6f4` / `#1e1f20` (다크 `#e6e7ea` / `#111214` / `#ffffff`)                         | 먹색(글자색보다 한 단계 옅다). 모든 버튼·글자 링크, 선택된 메뉴, 숙련도 점수 막대                                |
| `primary-soft` / `primary-pill`                | `#d7d7d5` / `#cbcbc9` (다크 `#262930` / `#30333b`)                                                 | 작은 강조: 아이콘 상자, 선택된 단계·버튼 / 알약형 보조 버튼                                                      |
| `surface` / `surface-raised` / `surface-muted` | `#e2e2e0` / `#eeeeec` / `#d7d7d5` (다크 `#111214` / `#191b1f` / `#262930`)                         | 사이트 바탕 / 카드·입력칸·드롭다운 / 표 머리·연한 칸·막대 바탕                                                   |
| `section` / `footer`                           | `#d7d7d5`, 푸터 `#e2e2e0` (다크 `#1d2025`, 푸터 `#111214`)                                         | 큰 안내 상자 / 푸터 배경 (글자는 `heading`)                                                                      |
| `line` / `line-strong`                         | `#cfcfcd` / `#bdbdbb` (다크 `#2b2e35` / `#3a3d45`)                                                 | 구분선, 카드 테두리                                                                                              |
| `input-border`                                 | `#7a7b7e` (다크 `#70737c`)                                                                         | 입력칸·검색칸 테두리 (바탕 대비 3:1 이상)                                                                        |
| `ink` / `ink-soft` / `ink-muted`               | `#1e1f20` / `#4f5052` / `#5a5b5e` (다크 `#e6e7ea` / `#9a9da6` / `#8f929b`)                         | 본문 / 보조 글자 / 캡션·메타 (모든 바탕에서 4.5:1 이상)                                                          |
| `ai` / `ai-soft` / `ai-border` / `ai-chip`     | `#5b3bb0` / `#e6e2f0` / `#cdc3e6` / `#ddd6ee` (다크 `#c3b2f5` / `#1f1c2b` / `#383152` / `#292440`) | AI가 만든 콘텐츠만                                                                                               |
| `highlight` / `on-highlight`                   | `#e3f76a` / `#1e1f20` (다크 `#3b4224` / `#e3f78f`)                                                 | 가져온 대화에서 찾은 키워드·검색어 형광펜(고유 표시)만, 메인 첫 화면 예시 장면 포함 (가린 표시는 `primary-soft`) |
| `strength` / `strength-soft`                   | `#1a6b3c` / `#d5e3d9` (다크 `#7fd6a2` / `#14261c`)                                                 | 강점 표시                                                                                                        |
| `weakness` / `weakness-soft` / `weakness-bar`  | `#a03523` / `#ecd9d4` / `#cf5440` (다크 `#f2a497` / `#33201c` / `#e07a69`)                         | 보완 필요 표시 / 그 바탕 / 보완 필요 개념의 점수 막대                                                            |
| `chart-pre` / `chart-post`                     | `#d95926` / `#303236` (다크 `#d95926` / `#e6e7ea`)                                                 | 사전·사후평가 비교 그래프                                                                                        |
| `danger`                                       | `#a81818` (다크 `#fca5a5`)                                                                         | 오류 메시지만                                                                                                    |
| `shade`                                        | `#1e1f20` (다크 `#000000`)                                                                         | 그림자 색 (`shadow-shade/10`처럼 투명도는 쓰는 곳에서)                                                           |
| `overlay`                                      | `#1e1f20` (다크 `#000000`)                                                                         | 확인 창 뒤를 덮는 막 (`backdrop:bg-overlay/50`)                                                                  |

- `ai` 색을 쓰는 곳: AI 설명, 판단 근거 요약, AI 추천 학습 순서와 "이 순서인 이유", 챗봇 답변, 대시보드 "왜 여기에 있나요?", 해설·피드백·모범 답안·다음 개념 제안. 점수·채점 상태·결과 판단·단계 상태·숙련도는 서버 값 그대로 먹색(`primary`)이다.
- 다크모드는 같은 중립 회색을 어둡게 옮긴 바탕(`surface` < 카드 `surface-raised` < 연한 칸 `surface-muted`)에 밝은 회색(`#e6e7ea`) 버튼이다. 기본값은 기기 설정을 따르고, 상단바의 화면 모드 버튼 하나(`ThemeToggle`, 누르면 지금 보이는 모드의 반대로 바뀜, `useThemeStore`)로 바꾼다.
- 페이지 본문 폭은 `max-w-page`(1200px), 자주 쓰는 글자 크기는 `text-body`(15px)·`text-caption`(13px) 토큰을 쓴다.
- 폰트: Pretendard (대체: Noto Sans KR, 시스템 폰트)

## 10. 폴더 구조와 도구

- **폴더:** `src/`는 `api/`(Axios 인스턴스·기능별 API 함수), `components/`(공통 UI·레이아웃·`AsyncBoundary`), `constants/`, `hooks/`(`useCourses`·`useMe` 등), `mocks/`(백엔드 없이 쓰는 샘플 데이터), `pages/`(페이지는 default export, 페이지 전용 컴포넌트는 `pages/<페이지>/components/`), `router/`(라우트·로그인 가드), `store/`(Zustand), `styles/`, `types/`(백엔드 DTO와 같은 모양), `utils/`(`conversation/` 대화 파싱·필터·마스킹, `layout/` 배치 JSON 스키마)로 나눈다.
- **ESLint가 막는 규칙**(`eslint.config.js`, 이유는 실패 메시지에): `motion.*`(→ `m.*`), `dangerouslySetInnerHTML`, `import.meta.env.VITE_USE_MOCK` 직접 읽기(→ `useDemoStore.ts`), `useMutation` 직접 가져오기(→ `useSingleFlightMutation`), 컴포넌트 파일에서 컴포넌트 아닌 것 내보내기(`react-refresh/only-export-components`). 컴포넌트 파일은 컴포넌트만 내보낸다(개발 중 Fast Refresh가 상태를 유지하도록). 상수·도우미 함수는 같은 폴더의 소문자 파일로(`storySteps.ts`, `consentNotices.ts` 처럼).
- **ESLint 예외:** 파일 예외는 `files` 객체로 해당 항목만 빼고(같은 규칙을 덮어쓰면 옵션이 합쳐지지 않으니 남길 항목을 다시 넘긴다), 한 줄 예외는 `// eslint-disable-next-line <규칙> -- 이유`.
- **클래스 순서:** `prettier-plugin-tailwindcss`가 `className`·`cn()` 안을 정렬한다. `TONE_CLASS` 같은 상수 문자열은 정렬하지 않는다.
- **요청 경로:** 개발은 Vite 프록시가 `/api`를 `localhost:8080`으로, 배포는 Vercel rewrite가 백엔드로 넘긴다.
- **러스트 WASM 빌드:** `npm run build:wasm`에는 rustup `wasm32-unknown-unknown` 대상과 `wasm-pack`이 필요하다. CI `npm run check:wasm`은 소스 해시(`SOURCE_HASH`)로 빌드 결과 커밋을 빠뜨렸는지 잡는다. 운영 CSP는 WASM 때문에 `'wasm-unsafe-eval'`을 허용한다(`docs/deploy.md`).
- **`index.html` 인라인 스크립트:** 운영 CSP가 sha256 해시로만 허용한다. 고치면 `frontend/vercel.json`의 해시도 바꾼다(CI `npm run check:csp`가 잡고 새 해시를 알려 준다).
