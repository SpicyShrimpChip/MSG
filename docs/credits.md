# 만드는 데 쓴 것: 오픈소스·도구·참고 자료

[README](../README.md)에서 옮긴 목록입니다. 서비스 설명은 README에, 여기에는 쓴 것의 목록만 둡니다.

## 사용한 오픈소스와 라이선스

직접 가져다 쓰는 주요 오픈소스입니다. 모두 상용·공개 배포가 가능한 라이선스이고, 각 라이선스 문구는 설치되는 패키지에 함께 들어 있습니다. 전체 목록은 [`frontend/package.json`](../frontend/package.json), [`backend/build.gradle`](../backend/build.gradle), [`frontend/wasm/conversation-core/Cargo.toml`](../frontend/wasm/conversation-core/Cargo.toml)에 있습니다.

| 분야 | 오픈소스 | 라이선스 |
| --- | --- | --- |
| 화면 기본 | [React](https://github.com/facebook/react), [React Router](https://github.com/remix-run/react-router), [TanStack Query](https://github.com/TanStack/query), [Zustand](https://github.com/pmndrs/zustand), [Axios](https://github.com/axios/axios), [zod](https://github.com/colinhacks/zod), [react-error-boundary](https://github.com/bvaughn/react-error-boundary) | MIT |
| 화면 꾸밈 | [Tailwind CSS](https://github.com/tailwindlabs/tailwindcss), [tailwind-merge](https://github.com/dcastil/tailwind-merge), [clsx](https://github.com/lukeed/clsx), [Motion](https://github.com/motiondivision/motion) | MIT |
| AI 화면 효과 | [thinking-orbs](https://www.npmjs.com/package/thinking-orbs)(AI 응답을 기다리는 점 구슬), [border-beam](https://www.npmjs.com/package/border-beam)(새 분석 결과가 도착했을 때 테두리 빛) | MIT |
| 아이콘·글꼴 | [Lucide](https://github.com/lucide-icons/lucide) / [Pretendard](https://github.com/orioncactus/pretendard) | ISC / OFL-1.1 |
| 대화 보기 | [react-markdown](https://github.com/remarkjs/react-markdown), [remark-gfm](https://github.com/remarkjs/remark-gfm)(AI 답변 마크다운을 HTML 문자열 없이 그림) | MIT |
| 대화 파일 처리(Rust) | [miniz_oxide](https://github.com/Frommi/miniz_oxide)(압축 풀기), [crc32fast](https://github.com/srijs/rust-crc32fast), [regex](https://github.com/rust-lang/regex)(개인정보 가리기), [memchr](https://github.com/BurntSushi/memchr), [serde](https://github.com/serde-rs/serde), [wasm-bindgen](https://github.com/rustwasm/wasm-bindgen) | MIT 또는 Apache-2.0 등 복수 선택 |
| 서버 | [Spring Boot](https://github.com/spring-projects/spring-boot)(Web·Security·Data JPA·Validation), [springdoc-openapi](https://github.com/springdoc/springdoc-openapi), [Flyway](https://github.com/flyway/flyway), [JJWT](https://github.com/jwtk/jjwt), [Apache PDFBox](https://pdfbox.apache.org/)(PDF 본문 추출) | Apache-2.0 |
| 서버 보조 | [Lombok](https://github.com/projectlombok/lombok) / [H2](https://github.com/h2database/h2database)(테스트 DB) / [PostgreSQL JDBC](https://github.com/pgjdbc/pgjdbc) / [ArchUnit](https://github.com/TNG/ArchUnit)(구조 규칙 테스트) | MIT / MPL-2.0·EPL-1.0 / BSD-2-Clause / Apache-2.0 |
| DB·배포 | [PostgreSQL](https://www.postgresql.org/), [pgvector](https://github.com/pgvector/pgvector) / [Caddy](https://github.com/caddyserver/caddy)(자동 HTTPS) | PostgreSQL License / Apache-2.0 |
| 개발 도구 | [Vite](https://github.com/vitejs/vite), [Vitest](https://github.com/vitest-dev/vitest), [ESLint](https://github.com/eslint/eslint), [Prettier](https://github.com/prettier/prettier), [Husky](https://github.com/typicode/husky), [lint-staged](https://github.com/lint-staged/lint-staged), [fflate](https://github.com/101arrowz/fflate)(테스트용 zip 만들기) / [TypeScript](https://github.com/microsoft/TypeScript) | MIT / Apache-2.0 |

외부 AI(OpenAI, Anthropic, Google)와 가입 화면 봇 확인(Cloudflare Turnstile)은 오픈소스가 아니라 각 회사의 API·서비스를 이용 약관에 따라 씁니다.

## 함께 쓴 Claude Code 스킬·플러그인

| 도구 | 쓴 곳 |
| --- | --- |
| [Claude Code](https://claude.com/claude-code) | 설계부터 구현, 테스트까지 전반에 씀. README의 개발 장치도 모두 Claude Code 설정([`.claude/`](../.claude/))으로 둡니다 |
| [context7](https://github.com/upstash/context7) | React 19, Tailwind CSS 4처럼 최신 버전의 공식 문서를 확인하며 작성 |
| [superpowers](https://github.com/obra/superpowers) | 기능마다 브레인스토밍 → 계획 → 검증 순서로 진행 |
| [graphify](https://github.com/Graphify-Labs/graphify) | 코드 관계 그래프로 수정할 때 영향 범위 확인 |
| `/code-review`, `/security-review`, `/simplify` | Claude Code 기본 명령. 코드·보안·개인정보·API 형식·단순화·접근성을 나눠 맡긴 레포 전체 검토에 씀 |
| [gstack](https://github.com/garrytan/gstack)의 `/qa-only` | 실제 브라우저로 체험 모드와 운영 주소의 흐름을 눌러 보고 보고서만 남기는 점검 |
| claude-code-setup | 지금 쓰는 훅·스킬·검토 담당 AI를 정할 때 자동화 후보 찾기 |
| frontend-design, ui-design-review, Design, unslop | 화면 검토, UX 문구·접근성 점검, 디자인 개편 |
| brand-studio, [everything-claude-code](https://github.com/affaan-m/everything-claude-code)의 marketing-campaign | 배너·공유 이미지 문구의 방향 잡기 |
| [Blender](https://www.blender.org/) | 랜딩 첫 화면·마지막 구역의 종이 그림을 Claude가 쓴 스크립트로 렌더함(그림만 레포에 두고 렌더 스크립트는 넣지 않음) |

## 개발·운영 도구

| 도구 | 하는 일 |
| --- | --- |
| [`tools/fake-llm`](../tools/fake-llm) | OpenAI·Anthropic·Gemini 응답 모양을 흉내 내는 개발 전용 가짜 AI 서버. 요금 없이 분석·퀴즈·채점·요약 흐름을 시험하고, 제공사별 실패도 흉내 냅니다 |
| [`tools/seed`](../tools/seed) | 로컬 백엔드에 시험 계정·과목·가져온 대화·퀴즈를 한 번에 만듭니다(지어낸 값만 씀) |
| `/dev/mask` 화면 | 개발 서버에서만 열리는 개인정보 가리기 확인 화면. 브라우저 가리기 결과와 서버 재검사 결과를 나란히 봅니다 |
| [`tools/release.sh`](../tools/release.sh) | 운영 내보내기. `production`을 `main`까지 옮기고, CI 결과와 운영 주소의 새 버전 반영까지 확인합니다 |
| [`deploy/check.sh`](../deploy/check.sh), [`deploy/backup.sh`](../deploy/backup.sh) | 서버 상태를 읽기만 해서 항목마다 정상·확인 필요로 보여 주고, DB와 업로드 파일을 매일 백업합니다(7일 보관) |
| Renovate ([`.github/renovate.json5`](../.github/renovate.json5)) | 의존성 업데이트 PR을 만들고, 1.0 이상 패키지의 마이너·패치는 CI를 통과하면 자동으로 합칩니다 |

쓰는 법은 [`setup.md`](setup.md)(개발 도구)와 [`deploy.md`](deploy.md)(운영)에 있습니다.

## 참고한 자료

| 분야 | 자료 | 어떻게 썼나 |
| --- | --- | --- |
| 숙련도 | Khan Academy 숙련도 단계, 지식 추적(BKT)·Elo 등 학습 모델 | 숫자 대신 단계로 보여 주는 방향을 참고했고, 모델을 구현하지는 않았습니다. 서지 정보는 [`frontend-requests.md`](frontend-requests.md) 5-10절 |
| 퀴즈 | 개정 블룸 분류(Bloom) | 문제마다 인지 수준을 붙여 만듭니다 |
| 개인정보 | 개인정보보호위원회 개인정보 처리방침 작성지침 | 처리방침 항목을 작성지침 원문 항목에 맞췄습니다 |
| 화면 | 게슈탈트([gestalt.stream](https://gestalt.stream)) 공개 예시(Contra Labs 디자인 벤치마크 1위 모델) | 랜딩·앱 화면을 다듬을 때 색·글자 크기·구역 구성을 참고했습니다. 개발할 때(2026년 12월)는 사전 신청만 받아 모델을 직접 쓰지 않았습니다 |
| 화면 움직임 | Apple 제품 소개 페이지 | 스크롤에 따라 장면이 바뀌는 랜딩 움직임을 만들 때 참고했습니다 |
